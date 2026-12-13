import { useEffect, useRef, useState } from 'react';
import { currentProfile } from '../lib/account';
import { changeCase, handOffIfCurrent } from '../lib/caseStore';
import { applyCommsEvents, commsRequest, practiceLabel, type Review, type CommsStatus } from '../lib/comms';
import { bankEmailLetter, buildAmendment, buildPacket, type FilingLanguage } from '../lib/filings';
import { BANK_CC, findBranchIfsc, lookupIfsc, maskAccount, openInGmail, mailtoUrl, recallBranchHints, rememberBranchHints, sbiBranchEmail, type BranchInfo } from '../lib/bankEmail';
import { missionSnapshot } from '../lib/missionLedger';
import { directoryEntry } from './actions/builders';
import { useMission } from './MissionController';

const button = 'btn-line !w-auto !px-4 !py-2 text-sm';

export function Communications({ language, initialProvider }: { language: FilingLanguage; initialProvider: 'outbox' | 'ivr' }) {
  const m = useMission()!;
  const c = m.record!;
  const banks = m.steps.filter(s => s.recipient.channel === 'bank');
  const [selected, select] = useState(m.selected?.recipient.channel === 'bank' ? m.selected.id : banks[0]?.id);
  const bank = banks.find(s => s.id === selected) ?? banks[0];
  const snapshot = missionSnapshot(c)!;
  const status = m.comms.status;
  const last = c.communications ?? [];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const hints = useRef(recallBranchHints()).current;
  const [ifsc, setIfsc] = useState(hints.ifsc || '');
  const [info, setInfo] = useState<BranchInfo | null>(null);
  useEffect(() => {
    setInfo(null);
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(ifsc)) return;
    let live = true;
    void lookupIfsc(ifsc).then(r => { if (live) setInfo(r); });
    return () => { live = false; };
  }, [ifsc]);
  const [found, setFound] = useState<BranchInfo | null>(null);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    if (ifsc || !hints.place || !hints.city) return;
    let live = true;
    setSearching(true);
    void findBranchIfsc(hints).then(r => { if (!live) return; setSearching(false); if (r) { setFound(r); rememberBranchHints(['IFSC ' + r.ifsc]); setIfsc(r.ifsc); } });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const code = ifsc.toUpperCase();
  const branchTo = code.startsWith('SBIN') ? sbiBranchEmail(code) : '';
  const ccInfo = BANK_CC[code.slice(0, 4)];
  const branchName = info ? [info.bank, info.branch && (/branch$/i.test(info.branch) ? info.branch : info.branch + ' branch'), info.city].filter(Boolean).join(', ') : hints.branch ? hints.branch + ' branch' : '';
  const account = [hints.accountTail && 'Account number: ' + maskAccount(hints.accountTail), code && 'IFSC: ' + code, branchName && 'Branch: ' + branchName].filter(Boolean) as string[];
  return <section aria-label="Communications agent" className="panel space-y-3 p-4">
    <h2 className="text-title" id="agent-heading-communications" tabIndex={-1} ref={heading}>{initialProvider === 'ivr' ? 'Call my bank' : 'Email my bank'}</h2>
    {m.comms.error && <p role="status">{m.comms.error}</p>}
    {banks.length > 1 && <label>Bank <select value={bank?.id} onChange={e => select(e.target.value)}>
      {banks.map(s => <option key={s.id} value={s.id}>{s.recipient.bank || 'Bank name missing'}</option>)}</select></label>}
    {bank && status && (() => {
      const packet = buildPacket(snapshot, bank.recipient, language, { reportedAt: bank.contactTime, alertReceivedAt: snapshot.alertReceivedAt });
      const prior = bank.reportedRev && missionSnapshot(c, bank.reportedRev);
      const amendment = prior && buildAmendment(prior, snapshot, bank.recipient, language);
      const document = amendment || packet;
      const letter = !amendment && language === 'en' && initialProvider === 'outbox' && packet.ready ? bankEmailLetter(snapshot, bank.recipient, packet, currentProfile()?.name || '', account) : null;
      return <ReviewForm key={JSON.stringify([c.id, c.currentRev, bank.id, language, document.draft, letter?.text, status.address, status.demo])}
        ifsc={ifsc} setIfsc={setIfsc} info={info} found={found} searching={searching} hints={hints} branchTo={branchTo} cc={ccInfo?.email || ''} ccSource={ccInfo}
        caseId={c.id} rev={c.currentRev} bank={directoryEntry(bank.recipient.bank)?.name || bank.recipient.bank || 'Your bank'}
        initialProvider={initialProvider} status={status} subject={letter?.subject ?? document.subject} text={letter?.text ?? document.draft} ready={!!amendment || packet.ready} />;
    })()}
    {!status && !m.comms.error && <p role="status">Connecting to the communications agent…</p>}
    {last.length > 0 && <div className="space-y-2"><h3 className="font-semibold">Communication steps</h3>
      {last.slice().reverse().map(s => <Activity key={s.id} step={s} available={s.session === status?.session} />)}</div>}
  </section>;
}

function Activity({ step: s, available }: { step: import('../lib/mission').CommunicationStep; available: boolean }) {
  const [message, setMessage] = useState('');
  const [letter, setLetter] = useState<Review['review']>();
  const [busy, setBusy] = useState(false);
  async function run(action: string) {
    setBusy(true);
    try {
      const result = await commsRequest<Partial<Review>>({ action, caseId: s.caseId, id: s.id });
      if (result.review) setLetter(result.review);
      setMessage('');
    }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Could not update activity.'); }
    finally { setBusy(false); }
  }
  return <div className="space-y-1 border-t pt-2">
    <strong>{s.bank} · {s.kind === 'email' ? 'Email' : 'Phone'} · v{s.rev}</strong><p>{practiceLabel(s)} · {s.message}</p>
    {available && s.provider === 'outbox' && s.state === 'watching' && <button disabled={busy} className={button} onClick={() => void run('simulate_reply')}>Simulate inbox reply</button>}
    {available && s.provider === 'outbox' && ['reply','watching'].includes(s.state) && <button disabled={busy} className="link" onClick={() => letter ? setLetter(undefined) : void run('outbox_letter')}>{letter ? 'Close letter' : 'Read outbox letter'}</button>}
    {letter?.kind === 'email' && <div><p>To {letter.to}</p><strong>{letter.subject}</strong><pre className="whitespace-pre-wrap break-words font-sans">{letter.text}</pre></div>}
    {s.kind === 'phone' && !['finished','stopped'].includes(s.state) && <button disabled={busy} className={button} onClick={() => void run('stop')}>End call</button>}
    {message && <p role="status">{message}</p>}
  </div>;
}

function ReviewForm({ caseId, rev, bank, status, subject, text, ready, initialProvider, ifsc, setIfsc, info, found, searching, hints, branchTo, cc, ccSource }: {
  ifsc: string; setIfsc: (v: string) => void; info: BranchInfo | null; found: BranchInfo | null; searching: boolean; hints: { place?: string; city?: string }; branchTo: string; cc: string; ccSource?: { url: string; checked: string };
  caseId: string; rev: number; bank: string; status: CommsStatus; subject: string; text: string; ready: boolean;
  initialProvider: 'outbox' | 'ivr';
}) {
  const [provider, choose] = useState<'outbox'|'gmail'|'ivr'|'twilio'>(initialProvider);
  const [to, setTo] = useState(''), [own, setOwn] = useState(''), [pairing, setPairing] = useState('');
  const [preview, setPreview] = useState<Review>();
  const [subj, setSubj] = useState(subject), [body, setBody] = useState(text);
  const [gTo, setGTo] = useState(branchTo), [gCc, setGCc] = useState(cc);
  const { setReviewingComms } = useMission()!;
  useEffect(() => {
    if (!preview) return;
    setReviewingComms(preview.review.kind);
    return () => setReviewingComms(undefined);
  }, [preview, setReviewingComms]);
  const [busy, setBusy] = useState(false), running = useRef(false);
  const [message, say] = useState('');
  const email = provider === 'outbox' || provider === 'gmail';
  const recipient = provider === 'outbox' ? status.simulatedAddress : status.demo ? status.address : to;
  async function run(fn: () => Promise<void>) {
    if (running.current) return;
    running.current = true; setBusy(true); say('');
    try { await fn(); } catch (e) { say(e instanceof Error ? e.message : 'Could not complete the request. Check activity.'); }
    finally { running.current = false; setBusy(false); }
  }
  function prepare() {
    void run(async () => {
      const review = await commsRequest<Review>({ action: 'prepare', provider, kind: email ? 'email' : 'phone', caseId, rev, bank,
        ...(email ? { to: recipient, subject, text } : provider === 'twilio' ? { own, pairing } : {}) });
      setPairing(''); setPreview(review);
    });
  }
  function sendNow() {
    void run(async () => {
      const review = await commsRequest<Review>({ action: 'prepare', provider, kind: 'email', caseId, rev, bank, to: recipient, subject: subj, text: body });
      await send(review);
    });
  }
  function confirm() {
    if (preview) void run(() => send(preview));
  }
  async function send(reviewed: Review) {
    {
      let receipt: CommsStatus | undefined;
      const result = await handOffIfCurrent(caseId, rev, async () => {
        receipt = await commsRequest<CommsStatus>({ action: 'confirm', caseId, rev, ...reviewed });
      });
      setPreview(undefined);
      if (receipt) await changeCase(caseId, c => applyCommsEvents(c, receipt!.events));
      say(result.status === 'copied' ? (reviewed.review.kind === 'email' ? 'Email sent. ' : 'Confirmation received. ') + 'Follow the activity below.' : 'The saved version could not be verified. Reopen the current case.');
    }
  }
  const r = preview?.review;
  return <div className="space-y-3">
    <p>{provider === 'outbox' ? 'Local outbox simulation. The letter stays on this laptop.' : provider === 'ivr' ? 'Local IVR simulation. Both sides of the call run on this laptop.'
      : status.demo ? 'Demo safety is on. Live delivery is limited to your own contacts.' : 'Live destinations are enabled. Review each destination before confirming.'}</p>
    <fieldset disabled={busy || !!preview} className="space-y-2">
      <label className="block">Provider <select value={provider} onChange={e => { choose(e.target.value as typeof provider); say(''); }}>
        {initialProvider === 'outbox' ? <><option value="outbox">Local outbox simulator</option>
          {status.google && <option value="gmail">My Gmail</option>}</> : <><option value="ivr">Local IVR simulator</option>
          {status.phone && <option value="twilio">Live phone provider</option>}</>}</select></label>
      {provider === 'gmail' && !status.address && <button className={button} onClick={() => void run(async () => {
        const { url } = await commsRequest<{ url: string }>({ action: 'oauth_start', caseId }); location.assign(url);
      })}>Connect my Gmail</button>}
      {provider === 'gmail' && status.address && <p>Connected as {status.address}. Reply checks run for this laptop session, up to 24 hours. <button className="link" onClick={() => void run(async () => {
        await commsRequest({ action: 'disconnect', caseId }); say('Gmail disconnected.');
      })}>Disconnect Gmail</button></p>}
      {email && (provider === 'gmail' && !status.demo ? <label className="block">Recipient from your bank’s official contact page
        <input className="line-input w-full" type="email" autoComplete="off" value={to} onChange={e => setTo(e.target.value)} /></label>
        : <p>To {recipient || 'your connected Gmail address'}</p>)}
      {provider === 'twilio' && <><label className="block">Your enrolled mobile number, including country code
        <input className="line-input w-full" type="tel" autoComplete="tel" value={own} onChange={e => setOwn(e.target.value)} /></label>
        <label className="block">Your Turant phone pairing key<input className="line-input w-full" type="password" autoComplete="off" value={pairing} onChange={e => setPairing(e.target.value)} /></label></>}
      {email && !ready && <p>Review the payment evidence and confirm which debit belongs in this bank’s letter.</p>}
      {email && ready && !preview && <div className="space-y-2" aria-label="Your email">
        <label className="block">Subject<input className="line-input w-full" data-testid="email-subject" value={subj} onChange={e => setSubj(e.target.value)} /></label>
        <label className="block">Email<textarea className="line-input w-full" data-testid="email-body" rows={16} value={body} onChange={e => setBody(e.target.value)} /></label>
        <label className="block">IFSC (optional)<input className="line-input w-full" data-testid="email-ifsc" value={ifsc} maxLength={11} autoCapitalize="characters" onChange={e => setIfsc(e.target.value.trim().toUpperCase())} /></label>
        {searching && <p role="status" className="text-sm text-muted">Looking up the IFSC for {hints.place}, {hints.city}…</p>}
        {found && <p data-testid="branch-lookup">Found: {found.bank}, {found.branch}, {found.city} <small>(IFSC {found.ifsc}, source: Razorpay IFSC)</small>{!branchTo && ' Check the branch email on your passbook or the bank’s branch locator.'}</p>}
        {info && !(found && found.ifsc === info.ifsc) && <p data-testid="branch-found">{info.bank}, {info.branch} branch, {info.city} <small>(source: IFSC lookup, Razorpay IFSC)</small></p>}
        <label className="block">To (bank branch email)<input className="line-input w-full" type="email" data-testid="email-to" value={gTo} onChange={e => setGTo(e.target.value)} /></label>
        {branchTo && gTo === branchTo && <p className="text-sm text-muted">Branch email (SBI's standard pattern; please check).</p>}
        {!gTo && <p className="text-sm text-muted">Add your branch's email; it is printed on your passbook or the bank's branch locator.</p>}
        <label className="block">Cc (bank grievance email, optional)<input className="line-input w-full" type="email" data-testid="email-cc" value={gCc} onChange={e => setGCc(e.target.value)} /></label>
        {gCc && gCc === cc && ccSource && <p className="text-sm text-muted">Official email from <a className="link" href={ccSource.url} target="_blank" rel="noreferrer">the bank's contact page</a>, checked {ccSource.checked}.</p>}
        <p className="text-sm text-muted">Opens Gmail with the email ready. Check it, then press Send in Gmail.</p>
        <button className="btn-main !w-auto !px-4 !py-2 text-sm" data-testid="open-gmail" disabled={!subj.trim() || !body.trim()} onClick={() => openInGmail({ to: gTo, cc: gCc, subject: subj, body })}>Open in Gmail</button>
        {' '}<a className="link" data-testid="other-mail" href={mailtoUrl({ to: gTo, cc: gCc, subject: subj, body })}>Other email app</a>
        <p className="text-sm text-muted">Demo only: the button below does not email the bank.</p>
        <button className={button} disabled={!recipient || !subj.trim() || !body.trim()} onClick={sendNow}>Send from Turant (demo outbox)</button>
      </div>}
      {!email && !preview && <button className={button} disabled={provider === 'twilio' && (!own || !pairing)}
        onClick={prepare}>Review call and bridge</button>}
    </fieldset>
    {r && <div aria-label="Exact action for confirmation" className="space-y-2 border-t pt-2">
      {r.kind === 'email' ? <><p>From {r.from}<br/>To {r.to}</p><strong>{r.subject}</strong>
        <pre className="whitespace-pre-wrap break-words font-sans">{r.text}</pre></> : <>
        <p>{r.provider === 'ivr' ? 'Call the local IVR and connect the simulated person.' : 'Call ' + r.to + (r.own === r.to ? ' (your own phone).' : ' and connect your phone at ' + r.own + ' when a representative answers.')}</p>
        {r.source && <a className="link" href={r.source} target="_blank" rel="noreferrer">Official support line</a>}
        <p>{r.provider === 'twilio' && 'The laptop will transcribe incoming menu audio. '}Turant can select menu options and wait on hold.</p></>}
      <button className={button} disabled={busy} onClick={confirm}>{r.kind === 'email' ? 'Confirm recipient and send exact letter' : 'Confirm call and connection'}</button>
      <button className="link" disabled={busy} onClick={() => setPreview(undefined)}>Cancel review</button>
    </div>}
    {!email && <details open><summary>Case summary for the call · version {rev}</summary>
      <p className="whitespace-pre-wrap break-words">{text}</p></details>}
    {message && <p role="status">{message}</p>}
  </div>;
}
