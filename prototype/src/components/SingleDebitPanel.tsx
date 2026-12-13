import { useEffect, useRef, useState } from 'react';
import { blockChecklist } from './actions/builders';
import { EvidenceImage } from './EvidenceImage';
import { FilingPacket } from './FilingPacket';
import { Communications } from './Communications';
import { CaseAgents } from './CaseAgents';
import { WarmIcon } from './WarmIcon';
import { PortalAutopilot } from './PortalAutopilot';
import { TrailCard } from './TrailCard';
import { StepHeading } from './StepHeading';
import { useMission } from './MissionController';
import { takeEmailRequest } from './ChatAgents';
import { parseDebitProof } from '../lib/evidence';
import { PORTAL_CHECKLIST } from '../lib/filings';
import { commandFor, containsCredential } from '../lib/missionCommands';
import { missionSnapshot } from '../lib/missionLedger';
import { formatMoney } from '../lib/missionSpeech';
import type { MissionLedger, MissionSnapshot, MissionStep, Recipient } from '../lib/mission';
import { PORTAL_HOME, PORTAL_MANUAL, portalGuide, supplementDebit } from '../lib/singleDebit';
import { useListen } from '../lib/useListen';
import { speech } from '../lib/speech';
import { spokenDigits } from '../lib/format';
import type { UI } from '../ui';
import directory from '../data/helplines.json';

const title = { block: 'Block now', call1930: 'Call 1930', portal: 'File on cybercrime.gov.in', bank: 'Bank dispute letter', followup: 'Follow-up' };
const stepHints = { block: 'Contact your bank', call1930: 'Review your call script', portal: 'Review the portal fields', bank: 'Review your draft', followup: 'Use your complaint reference' };
const button = 'btn-line !w-auto !px-4 !py-2';
const stateText: Record<MissionStep['state'], string> = { todo: 'To do', busy: 'Could not get through', reported: 'Done, self-reported',
  prepared: 'Prepared', reference_recorded: 'Acknowledgement saved', skipped: 'Skipped', handoff_requested: 'Opened · outcome pending' };

export function SingleDebitPanel({ ui, snapshot, onNew, onCopy, onHandoff, showPlan }: {
  ui: UI; snapshot: MissionSnapshot; onNew: () => void;
  showPlan?: boolean;
  onCopy: (rev: number, text: string) => Promise<boolean>;
  onHandoff: (rev: number, go: () => void, recipient: Recipient) => Promise<boolean>;
}) {
  const m = useMission()!, c = m.record!;
  const [overview, setOverview] = useState(!!showPlan);
  const step = m.selected ?? m.next?.step ?? m.steps[m.steps.length - 1];
  const channel = step.recipient.channel;
  const row = snapshot.transactions[0];
  const [pickedBank, setPickedBank] = useState('');
  const knownBank = row.bank || pickedBank;
  const bank = blockChecklist(knownBank);
  const [typed, setTyped] = useState('');
  const [language, setLanguage] = useState<'en' | 'hi'>(ui.speakLang === 'hi-IN' ? 'hi' : 'en');
  const mic = useListen();
  const inputRun = useRef(0);
  const guide = portalGuide(snapshot);
  const field = guide[step.portalField ?? 0];
  const call = m.steps.find(s => s.id === 'call1930')!;
  const amount = formatMoney(row.amountMinor!);
  const blockScript = 'I am reporting a ' + amount + ' debit. Please block the affected card or payment access and confirm what you blocked.';
  const callScript = 'I want to report a ' + amount + ' debit. Bank: ' + (row.bank || "I don't know yet") +
    '. Transaction time: ' + (row.time?.text || "I don't have it yet") + '. Payment app: ' + (snapshot.fields.paymentApp?.value || "I don't have it yet") +
    '. ' + (row.reference?.label || 'UTR') + ': ' + (row.reference?.value || "I don't have it yet") + '. Please give me the acknowledgement number.';
  const say = (text: string) => {
    const readback = text.replace(/((?:acknowledgement |UTR[: ]+)[A-Za-z/-]*)(\d+)/gi,
      (_, label: string, digits: string) => label + spokenDigits(digits));
    void ui.say(() => readback, true);
  };
  useEffect(() => {
    // The person asked for the email ("bank manager ko email likh do"): open the email draft instead of stopping at the phone step.
    const asked = takeEmailRequest();
    if (asked.length) { void m.startAgent('email', [...snapshot.narrative, ...asked], 'voice').then(note => { if (note) m.setMessage(note); }); return () => { inputRun.current++; }; }
    if (m.intake) say('Block now through your bank. Then call 1930. ' + blockScript);
    return () => { inputRun.current++; };
  }, []);
  function turn(text: string, source: 'typed' | 'voice' = 'typed') {
    if (!text.trim() || m.busy) return;
    ui.session?.turn(ui.speakLang);
    const reply = m.hear(text, source);
    if (reply) void reply.then(say);
    else { m.setMessage('Say the outcome, give the acknowledgement number, or ask what is left.'); }
    setTyped('');
  }
  function listen() {
    const current = m.capture(), run = ++inputRun.current;
    speech.cancelSpeech();
    mic.start({ lang: ui.speakLang, onOutcome: o => {
      if (run !== inputRun.current || !current()) return;
      if (o.kind === 'heard') turn(o.text, 'voice');
      else m.setMessage('Try speaking again or type your answer.');
    } });
  }
  function handoff(target: MissionStep, url: string) {
    m.choose(target);
    void m.execute(commandFor(c, 'request_handoff', target), () => window.location.assign(url));
  }
  function dial(target: MissionStep, number: string, label: string) {
    const url = 'tel:' + number.replace(/\s/g, '');
    return m.sessionOnly ? <a key={number} className={button} href={url}>{label}</a>
      : <button key={number} className={button} disabled={m.busy || target.state === 'handoff_requested'} onClick={() => handoff(target, url)}>{label}</button>;
  }
  async function openPortal() {
    // Reserve a tab inside the tap. Navigate only after the saved revision passes its guard.
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    let used = false;
    await m.execute(commandFor(c, 'request_handoff', step), () => {
      if (tab) tab.location.replace(PORTAL_HOME);
      else window.location.assign(PORTAL_HOME);
      used = true;
    });
    if (!used) tab?.close();
  }
  const ackStep = channel === 'call1930' || channel === 'portal';
  const saved = !m.intake && !m.sessionOnly;
  const showTrail = m.view === 'trail' || channel === 'call1930' || m.steps.some(s => s.id === 'block' && s.state === 'reported');
  const inPlan = overview && m.view === 'plan';
  const completed = (s: MissionStep) => s.state === 'reported' || s.state === 'reference_recorded';
  const doneCount = m.steps.filter(completed).length;
  useEffect(() => {
    if (typeof document !== 'undefined') document.querySelector('.layout')?.scrollTo(0, 0);
  }, [inPlan]);
  if (inPlan) return <main className="warm-page plan-overview page-in" data-testid="single-debit">
    <header className="warm-cap"><p className="cap-label">Recovery case</p><h1>Your recovery plan</h1>
      <div className="plan-meta"><span>{amount}{row.bank && ' · ' + row.bank}</span><strong>{doneCount} of {m.steps.length} done</strong></div>
      <div className="plan-segments" aria-hidden="true">{m.steps.map(s => <i key={s.id} data-done={completed(s)} />)}</div>
    </header>
    <div className="warm-stack">
      <ol className="plan-rows">{m.steps.map((s, i) => <li key={s.id}>
        <button data-next={m.next?.step?.id === s.id} data-done={completed(s)} disabled={m.busy} onClick={() => {
          setOverview(false); m.choose(s);
        }}>
          <span className="step-number">{completed(s) ? <WarmIcon name="check" /> : i + 1}</span>
          <span><strong>{title[s.recipient.channel]}</strong><small>{m.next?.step?.id === s.id && 'Next step · '}
            {s.state === 'todo' ? stepHints[s.recipient.channel] : stateText[s.state]}
            {s.recipient.reference && ' · ' + s.recipient.reference}</small></span><span aria-hidden="true">›</span>
        </button></li>)}</ol>
      <CaseAgents />
      {m.intake && <p className="hint">Unsaved report · Confirm your details with your first action.</p>}
      {m.sessionOnly && <p className="notice" role="alert">This session only · local saving is unavailable.</p>}
    </div>
  </main>;
  return <main className={`recovery-step step-${channel} page-in space-y-4 px-5 py-4`} data-testid="single-debit">
    <StepHeading step={channel}>
      <button className="plan-shortcut" aria-label="View recovery plan" onClick={() => { m.cancel(); m.setView('plan'); setOverview(true); }}>
        Recovery plan · Step {m.steps.findIndex(s => s.id === step.id) + 1} of {m.steps.length} <WarmIcon name="arrow" />
      </button>
      <h1 className="text-display font-display">{title[channel]}</h1>
      {channel === 'block' && <p>{knownBank ? 'Ask ' + knownBank + ' to block the card or payment access used for this debit.'
        : 'Choose the bank for this debit to find its contact details.'}</p>}
    </StepHeading>
    {channel === 'block' && <section className="space-y-2" aria-label="Block the payment access">
      {knownBank ? <div className="bank-contact-title"><i><WarmIcon name="bank" /></i>
          <div><strong>{bank.bank}</strong><small>{bank.contact?.purpose || 'Reported debit'} · {amount}</small></div></div>
        : <p>{amount} reported · <label>Which bank? <select className="line-input" value={pickedBank} onChange={e => setPickedBank(e.target.value)} aria-label="Which bank? Tap to choose">
          <option value="">Tap to choose</option>{directory.entries.filter(e => e.fraud.length).map(e => <option key={e.name}>{e.name}</option>)}</select></label></p>}
      {!!bank.contact?.numbers.length && <p className="bank-number">{bank.contact.numbers[0]}</p>}
      <div className="bank-dial-actions">
        {bank.contact?.numbers.map(n => dial(step, n, 'Call ' + n))}
      </div>
      {bank.contact ? <p className="contact-source"><a className="link" href={bank.contact.url} target="_blank" rel="noreferrer">Official bank source</a> · checked {bank.contact.checked}</p>
        : <p>Use your bank’s official app or call the number printed on your card.</p>}
    </section>}
    {channel === 'block' && <section className="script-slip"><h2 className="cap-label">What to say</h2>
      <blockquote>{blockScript}</blockquote>
      <button className="link" onClick={() => { ui.session?.result('Block script opened'); say(blockScript); }}>Read block script</button>
    </section>}
    {channel === 'block' && <section className="after-call-card"><h2 className="after-call">After the call</h2>
      <p>Record what the bank confirmed.</p>
      <div className="flex flex-wrap gap-2"><button className={button} onClick={() => turn('blocked')}>Blocked</button>
        <button className={button} onClick={() => turn("couldn't get through")}>Couldn’t get through</button></div>
      <div className="flex flex-wrap gap-2 national-contact">{dial(call, '1930', 'Dial 1930')}
        <button className="link" onClick={() => m.choose(call)}>Show 1930 script</button></div>
    </section>}
    {channel === 'call1930' && <section className="space-y-2">
      <blockquote>{callScript}</blockquote>
      <div className="flex flex-wrap gap-2">{dial(step, '1930', 'Dial 1930')}
        <button className={button} onClick={() => say(callScript)}>Read 1930 script</button></div>
    </section>}
    {m.intake && (m.view === 'trail' || channel === 'portal' || channel === 'bank') &&
      <div className="space-y-2"><p>Confirm the {amount} debit from {bank.bank} to use these case details with an agent.</p>
        <button className={button} disabled={m.busy} onClick={() => void m.confirmLedger()}>Confirm case details</button></div>}
    {channel === 'portal' && <section className="space-y-2">
      {saved && <PortalAutopilot key={snapshot.caseId} snapshot={snapshot} step={step} say={say} startLabel="Yes, proceed: fill the complaint form on my laptop" />}
      <details className="space-y-2" open={step.portalField !== undefined || !saved}><summary className="link cursor-pointer">Fill it myself</summary>
        <p>Follow the <a className="link" href={PORTAL_MANUAL} target="_blank" rel="noreferrer">NCRP citizen manual</a> and <a className="link" href={PORTAL_CHECKLIST} target="_blank" rel="noreferrer">filing checklist</a>. Complete each screen as shown on the portal.</p>
        <button className={button} disabled={m.busy || m.sessionOnly || step.state === 'handoff_requested'} onClick={() => void openPortal()}>Open official portal</button>
        <h2 className="text-title">{field.screen}</h2><p><strong>{field.label}</strong></p><p>{field.value || field.hint}</p>
        <div className="flex flex-wrap gap-2">{field.value && <button className={button} onClick={async () => {
          if (await onCopy(snapshot.rev, field.value)) m.setMessage('Copied ' + field.label + '.');
        }}>Copy {field.label}</button>}
        <button className={button} onClick={() => say(field.label + '. ' + (field.value || field.hint))}>Read field</button>
        {!!step.portalField && <button className={button} onClick={() => turn('previous')}>Previous field</button>}
        {(step.portalField ?? 0) < guide.length - 1 && <button className={button} onClick={() => turn('next')}>Next field</button>}</div>
      </details>
    </section>}
    {channel === 'bank' && <section className="space-y-2">
      <label>Letter language <select className="line-input" value={language} onChange={e => setLanguage(e.target.value as typeof language)}><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
      <FilingPacket snapshot={snapshot} recipient={step.recipient} language={language}
        prior={step.reportedRev && step.reportedRev < snapshot.rev ? missionSnapshot(c, step.reportedRev) : undefined}
        times={{ alertReceivedAt: snapshot.alertReceivedAt, reportedAt: step.contactTime }} onCopy={onCopy} onHandoff={onHandoff}/>
      {saved && <><div className="flex flex-wrap gap-2">
        <button className={button} onClick={() => m.openAgent('email')}>Email this letter</button>
        <button className={button} onClick={() => m.openAgent('phone')}>Call my bank for me</button>
      </div>
      {m.view === 'comms' && <Communications key={snapshot.caseId + m.commsProvider} language={language} initialProvider={m.commsProvider} />}</>}
      <button className={button} onClick={() => turn('done')}>I submitted the letter</button>
    </section>}
    {channel === 'followup' && <section className="space-y-2"><p>Ask your bank for an update. Keep these acknowledgements with the reply.</p>
      <p>1930 · {snapshot.filingReferences?.call1930 || 'Awaiting number'}<br/>Portal · {snapshot.filingReferences?.portal || 'Awaiting number'}</p>
      <button className={button} onClick={() => turn('done')}>I followed up</button></section>}
    {ackStep && <Acknowledgement key={step.id} step={step} say={say} onDone={() => turn('done')}/>}
    {step.state === 'handoff_requested' && <button className="link" onClick={() => {
      const op = { ...commandFor(c, 'record_outcome', step), args: { outcome: 'not_reported' as const } };
      m.propose(op, 'Record that this attempt did not reach the recipient?');
      say('Record that this attempt did not reach the recipient?');
    }}>I didn’t reach anyone or submit</button>}
    <section className="space-y-2" aria-label="Voice and typed commands">
      <button className="btn-main" disabled={m.busy || mic.transcribing} onClick={() => mic.listening ? mic.stop() : listen()}>{mic.listening ? 'Finish speaking' : 'Speak an answer'}</button>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); turn(typed); }}>
        <input className="line-input min-w-0 flex-1" aria-label="Type a case command" placeholder={m.pending ? 'Say or type yes to confirm' : 'Type an answer'} value={typed} maxLength={400} onChange={e => setTyped(e.target.value)} />
        <button className={button} disabled={m.busy || !typed.trim()}>Enter</button>
      </form>
      {m.message && <p role="status">{m.message}</p>}
      {m.pending && <div className="flex gap-3"><button className={button} disabled={m.busy} onClick={() => void m.confirm().then(say)}>Confirm this change</button>
        <button className="link" onClick={() => turn('cancel')}>Cancel</button></div>}
    </section>
    {m.intake && <p>Unsaved report · Confirm your details with your first action.</p>}
    {m.sessionOnly && <p role="alert">This session only · local saving is unavailable.</p>}
    <CaseAgents />
    {showTrail && <TrailCard key={snapshot.caseId + ':' + snapshot.rev} snapshot={snapshot} run={c.trailRun}
      editable={saved} language={language} focus={m.view === 'trail'} />}
    <details><summary>Recovery steps and saved outcomes</summary>
      {m.steps.map(s => <button key={s.id} className="btn-line text-left" onClick={() => m.choose(s)}>{title[s.recipient.channel]} · {stateText[s.state]} {s.recipient.reference}
        {s.recordedAt && <small> · {new Date(s.recordedAt).toLocaleString()}</small>}</button>)}
    </details>
    <Proof key={snapshot.rev} snapshot={snapshot} say={say}/>
    <details><summary>Review payment details</summary>
      <p>{row.bank} · {amount} · {row.time?.text || 'Time missing'} · {row.reference?.value || 'UTR missing'}</p>
      <button className="link" onClick={() => { m.cancel(); m.setView('evidence'); }}>Open evidence review</button>
    </details>
    <button className="link" onClick={onNew}>Start a new case</button>
  </main>;
}

function Acknowledgement({ step, say, onDone }: { step: MissionStep; say: (s: string) => void; onDone: () => void }) {
  const m = useMission()!;
  const [reference, setReference] = useState('');
  const name = step.id === 'portal' ? 'Portal' : '1930';
  function review() {
    const value = reference.trim();
    if (!value) return;
    if (containsCredential(value) || !/^[\p{L}\d][\p{L}\d /._-]{0,63}$/u.test(value)) {
      m.setMessage('Enter only the acknowledgement number from this channel.');
      return;
    }
    const message = 'Save ' + name + ' acknowledgement ' + value + '?';
    m.propose({ ...commandFor(m.record!, 'record_outcome', step), args: { outcome: 'reported', reference: value } }, message);
    say(message);
  }
  return <section className="space-y-2">
    <label>{name} acknowledgement number<input className="line-input w-full" inputMode="numeric" maxLength={64} value={reference}
      placeholder={step.recipient.reference || 'Say or enter the number'} onChange={e => { m.cancel(); setReference(e.target.value); }}/></label>
    <div className="flex flex-wrap gap-2"><button className={button} disabled={!reference.trim() || m.busy} onClick={review}>Read back number</button>
      <button className={button} onClick={onDone}>Reported without a number</button></div>
  </section>;
}

function Proof({ snapshot, say }: { snapshot: MissionSnapshot; say: (s: string) => void }) {
  const m = useMission()!;
  const [sms, setSms] = useState('');
  const [notice, setNotice] = useState('');
  function check(proof: MissionLedger) {
    const ledger = supplementDebit(m.record!.revisions.find(r => r.rev === snapshot.rev)!.ledger!, proof);
    if (!ledger) { m.resetDraft(); setNotice('No matching missing UTR or time found. Check the debit amount, bank and direction.'); return false; }
    const row = ledger.transactions[0];
    const message = 'For the ' + formatMoney(row.amountMinor!) + ' debit' + (row.bank ? ' from ' + row.bank : '') + ', use ' +
      [row.reference && 'UTR ' + row.reference.value, row.time?.text].filter(Boolean).join(', ') + '?';
    m.edit(ledger); setNotice(message); say(message);
    return true;
  }
  return <details className="space-y-2"><summary>Add optional payment proof</summary>
    <label>Bank SMS<textarea className="line-input w-full" maxLength={64000} value={sms} onChange={e => {
      if (m.draft) m.resetDraft();
      setNotice('');
      setSms(e.target.value);
    }} /></label>
    <button className={button} disabled={!sms.trim()} onClick={() => check(parseDebitProof(sms))}>Check this SMS</button>
    <EvidenceImage onAdd={check} supplement />
    {notice && <p role="status">{notice}</p>}
    {m.draft && <button className={button} disabled={m.busy} onClick={() => void m.confirmLedger()}>Confirm proof details</button>}
  </details>;
}
