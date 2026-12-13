import { useRef, useState } from 'react';
import { currentRevision } from '../lib/case';
import { guardedCopy, runMissionCommand } from '../lib/caseStore';
import { emptyLedger, type MissionStep, type Recipient } from '../lib/mission';
import { commandFor, recipientName, stepId } from '../lib/missionCommands';
import { disputed, missionSnapshot, missionTotals } from '../lib/missionLedger';
import { formatMoney, rowLabel } from '../lib/missionSpeech';
import { useListen } from '../lib/useListen';
import { urlFor } from '../router';
import type { UI } from '../ui';
import { blockChecklist } from './actions/builders';
import { useMission } from './MissionController';
import { EvidenceReview } from './EvidenceReview';
import { FilingPacket } from './FilingPacket';
import { TrailCard } from './TrailCard';
import { TrailPermission } from './TrailPermission';
import { SingleDebitPanel } from './SingleDebitPanel';
import { Communications } from './Communications';
import { PortalAutopilot } from './PortalAutopilot';

const states: Record<MissionStep['state'], string> = {
  todo: 'To do', prepared: 'Draft ready', handoff_requested: 'Handoff requested · outcome unknown', busy: 'Could not get through',
  reported: 'Reported · reference pending', reference_recorded: 'Reference saved', skipped: 'Skipped',
};
const action = 'btn-line !w-auto !px-4 !py-2 text-sm';

export function UrgentContacts({ bank = '' }: { bank?: string }) {
  const mission = useMission();
  const entry = blockChecklist(bank);
  if (mission?.record && currentRevision(mission.record).ledger?.singleDebit) return null;
  if (mission?.enabled && !mission.sessionOnly) return <details className="mx-5 my-2">
    <summary className="link cursor-pointer">Report urgently</summary>
    {mission.steps.filter(s => s.recipient.channel !== 'portal').map(s =>
      <button key={s.id} className={action} onClick={() => { mission.openOffer({ kind: 'mission', intent: 'resume' }); mission.prepare(s); }}>
        Review contact and script for {recipientName(s.recipient)}
      </button>)}
  </details>;
  return <details className="mx-5 my-2"><summary className="link cursor-pointer">Report urgently</summary>
    <div className="space-y-2 py-3">
      <a className={action} href="tel:1930">Open dialer for 1930</a>
      <p>Contact your bank through its official app, the number printed on your card, or a branch. You can report immediately with the details you have.</p>
      {entry.contact && <><p>{entry.bank} · {entry.contact.purpose}</p>{entry.contact.numbers.map(n =>
        <a key={n} className="link" href={'tel:' + n.replace(/\s/g, '')}>Call {n}</a>)}
        <p className="text-sm"><a className="link" href={entry.contact.url} target="_blank" rel="noreferrer">Bank source</a> · checked {entry.contact.checked}</p></>}
      <a className="link" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">Open the national cybercrime portal</a>
    </div>
  </details>;
}

export function MissionPanel({ ui, pinned, onCurrent, onNew, onChat, onCall }: {
  ui: UI; pinned?: number; onCurrent: () => void; onNew: () => void; onChat?: () => void; onCall?: () => void;
}) {
  const m = useMission()!;
  const c = m.record;
  const snapshot = c ? missionSnapshot(c, pinned ?? c.currentRev) : undefined;
  const ledger = m.draft?.ledger ?? (c ? currentRevision(c).ledger : undefined) ?? emptyLedger();
  const [typed, setTyped] = useState('');
  const [approval, setApproval] = useState('');
  const [lang, setLang] = useState<'en' | 'hi'>(ui.speakLang === 'hi-IN' ? 'hi' : 'en');
  const [pinnedStep, setPinnedStep] = useState<string>('portal');
  const mic = useListen();
  const micEpoch = useRef(0);
  const pinnedView = pinned !== undefined;
  const selection = pinnedView ? m.steps.find(s => s.id === pinnedStep) : m.selected ?? m.next?.step ?? m.steps[0];
  const totals = snapshot ? missionTotals(snapshot.transactions) : null;
  const editable = !pinnedView && (m.view === 'evidence' || !snapshot?.transactions.length && m.view === 'plan');
  function turn(text: string) {
    if (!text.trim()) return;
    ui.session?.turn(ui.speakLang);
    const handled = m.hear(text);
    if (!handled) { m.setMessage('Choose a payment to review, a reporting channel, or Resume.'); return; }
    void handled.then(reply => ui.say(() => reply));
  }
  function listen() {
    const current = m.capture(), epoch = ++micEpoch.current;
    mic.start({ lang: ui.speakLang, onOutcome: outcome => {
      if (epoch !== micEpoch.current || !current()) return;
      if (outcome.kind === 'heard') turn(outcome.text);
      else m.setMessage('Could not hear that. Try the microphone again or type your request.');
    } });
  }
  async function copy(rev: number, text: string) {
    if (!c || m.sessionOnly) return false;
    const result = await guardedCopy(c.id, rev, text);
    if (result.status !== 'copied') m.setMessage('Copy blocked. Check the current saved version.');
    return result.status === 'copied';
  }
  async function useDraft(rev: number, go: () => void, recipient: Recipient) {
    if (!c || m.sessionOnly) return false;
    const step = m.steps.find(s => s.id === stepId(recipient));
    if (!step) return false;
    const op = { ...commandFor(c, 'request_handoff', step), baseRev: rev };
    let opened = false;
    const open = () => { go(); opened = true; };
    if (pinnedView) await runMissionCommand(op, open);
    else await m.execute(op, open);
    return opened;
  }
  if (!pinnedView && snapshot?.singleDebit && snapshot.transactions.length === 1 && disputed(snapshot.transactions[0]) && m.view !== 'evidence') {
    return <SingleDebitPanel ui={ui} snapshot={snapshot} onNew={onNew} onCopy={copy} onHandoff={useDraft} />;
  }
  return <main className="recovery-plan page-in space-y-4 px-5 py-4" data-testid="mission">
    <h1 className="text-display font-display">Recovery case</h1>
    {m.sessionOnly && <p role="alert" className="notice">This session only · local saving is unavailable.</p>}
    {pinnedView && <p>Viewing saved version {pinned}. <button className="link" onClick={onCurrent}>Open current case</button></p>}
    {snapshot && <section className="panel space-y-2 p-4">
      <h2 className="font-semibold">Version {snapshot.rev} · {m.sessionOnly ? 'session preview' : 'confirmed'}</h2>
      {snapshot.transactions.length > 0 && totals ? <><p>Gross disputed <strong>{formatMoney(totals.grossMinor)}</strong></p>
        <p>Confirmed recovered {formatMoney(totals.recoveredMinor)} · Outstanding {formatMoney(totals.outstandingMinor)}</p></>
        : snapshot.fields.amount && <p>Reported amount {snapshot.fields.amount.currency || 'INR'} {String(snapshot.fields.amount.value)}</p>}
      {!pinnedView && <><p className="next-instruction">{m.next?.reason}</p>{m.next?.question && <p>{m.next.question}</p>}</>}
    </section>}
    {snapshot && <TrailCard key={snapshot.caseId + ':' + snapshot.rev} snapshot={snapshot} editable={!pinnedView && !m.sessionOnly}
      run={c?.trailRun} language={lang} focus={m.view === 'trail'} />}
    {!pinnedView && snapshot && <div className="flex flex-wrap gap-2">
      <button className={action} onClick={() => { m.cancel(); m.setView('evidence'); }}>Review evidence</button>
      <button className={action} onClick={() => { m.cancel(); m.setView('plan'); }}>Reporting steps</button>
    </div>}
    {editable && <section className="space-y-3">
      <EvidenceReview ledger={ledger} onChange={m.edit} />
      <label className="block">When did you receive the bank alert? (optional)
        <input className="line-input w-full" value={ledger.alertReceivedAt ?? ''} maxLength={64}
          onChange={e => m.edit({ ...ledger, alertReceivedAt: e.target.value || undefined })} />
      </label>
      <label className="block">How did you approve or discover the payments? (optional)
        <textarea className="line-input w-full" value={ledger.narrative.join('\n')} maxLength={2000}
          onChange={e => m.edit({ ...ledger, narrative: e.target.value.split('\n') })} />
      </label>
      <p className="text-sm">{m.draft ? 'Unsaved changes' : 'Confirm the details you want to use in your case.'}</p>
      <TrailPermission input={m.lookup} approval={approval} onChange={setApproval} />
      <button className="btn-main" disabled={m.busy} onClick={() => {
        const approved = approval === JSON.stringify(m.lookup) ? m.lookup : undefined;
        setApproval('');
        void m.confirmLedger(approved);
      }}>Confirm case details</button>
      {m.draft && <button className="link" onClick={m.resetDraft}>Reopen saved evidence</button>}
    </section>}
    {snapshot && <details><summary className="link cursor-pointer">Show how you got this</summary>
      <ol className="list-decimal space-y-2 pl-5">{snapshot.transactions.map(row => <li key={row.id}>
        <strong>{rowLabel(row)}</strong> · {row.direction} · {row.decision}
        {row.sourceIds.map(id => { const source = snapshot.evidence.find(s => s.id === id);
          return source && <details key={id}><summary>{source.label} · {source.location}</summary><p>{source.excerpt}</p></details>; })}
      </li>)}</ol></details>}
    {c && !pinnedView && (!snapshot?.singleDebit || snapshot.transactions.length !== 1) && <section className="space-y-2" aria-label="Reporting steps">
      <h2 className="text-title">Reporting steps</h2>
      {!m.sessionOnly && <button className="btn-line w-full text-left" onClick={() => m.openComms('outbox')}>Communications · Send a letter or call my bank</button>}
      {m.steps.map(s => <button className="btn-line w-full text-left" key={s.id} onClick={() => m.prepare(s)} disabled={m.busy}>
        {recipientName(s.recipient)} · {states[s.state]}{s.kind === 'portal_autopilot' ? ' · Portal autopilot' : ''}{s.recipient.reference ? ' · ' + s.recipient.reference : ''}
      </button>)}
    </section>}
    {c && !pinnedView && !m.sessionOnly && m.view === 'comms' && <Communications key={c.id + m.commsProvider} language={lang} initialProvider={m.commsProvider} />}
    {pinnedView && <label>Recipient <select value={pinnedStep} onChange={e => setPinnedStep(e.target.value)}>
      {m.steps.filter(s => s.id !== 'block' && s.id !== 'followup').map(s => <option key={s.id} value={s.id}>{recipientName(s.recipient)}</option>)}</select></label>}
    {snapshot && c && selection && (pinnedView || m.view === 'packet' || selection.state === 'handoff_requested') && <section className="space-y-3 panel p-4" aria-label="Recipient packet">
      <h2 className="text-title">{recipientName(selection.recipient)}</h2>
      {!pinnedView && !m.sessionOnly && selection.kind === 'portal_autopilot' &&
        <PortalAutopilot key={snapshot.caseId} snapshot={snapshot} step={selection} say={text => void ui.say(() => text)} />}
      <label>Document language <select value={lang} onChange={e => setLang(e.target.value as 'en' | 'hi')}><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
      <FilingPacket key={snapshot.caseId + ':' + snapshot.rev + ':' + selection.id} snapshot={snapshot} recipient={selection.recipient} language={lang}
        times={{ alertReceivedAt: snapshot.alertReceivedAt, reportedAt: selection.contactTime }}
        prior={selection.reportedRev && selection.reportedRev < snapshot.rev ? missionSnapshot(c, selection.reportedRev) : undefined}
        onCopy={copy} onHandoff={useDraft} />
      {!pinnedView && <ContactOutcome key={selection.id + ':' + snapshot.rev} step={selection} />}
    </section>}
    {c && !pinnedView && <section className="space-y-2">
      <label className="block">Ask about this case or correct a payment
        <input className="line-input w-full" value={typed} maxLength={400} placeholder="The second payment was mine" onChange={e => setTyped(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { turn(typed); setTyped(''); } }} /></label>
      <div className="flex flex-wrap gap-2">
        <button className={action} disabled={!typed.trim() || m.busy} onClick={() => { turn(typed); setTyped(''); }}>Review request</button>
        <button className={action} disabled={m.busy || mic.transcribing} onClick={() => mic.listening ? mic.stop() : listen()}>{mic.listening ? 'Finish speaking' : 'Speak a correction'}</button>
      </div>
    </section>}
    {m.message && <p className="notice" role="status">{m.message}</p>}
    {m.pending && !pinnedView && <div className="flex gap-2"><button className={action} disabled={m.busy} onClick={() => void m.confirm()}>Confirm this change</button>
      <button className="link" onClick={() => { m.cancel(); m.setMessage('Review cancelled.'); }}>Cancel</button></div>}
    {c && !m.sessionOnly && !pinnedView && <><a className="link" target="_blank" rel="noreferrer" href={urlFor('/report?case=' + encodeURIComponent(c.id) + '&rev=' + c.currentRev)}>Open version {c.currentRev} in a new tab</a>
      <details><summary>Case history</summary>{c.events.map((event, i) => <p key={i}><time>{new Date(event.at).toLocaleString()}</time> · {event.text}</p>)}</details></>}
    {!pinnedView && <nav className="flex flex-wrap gap-3">{onChat && <button className="link" onClick={onChat}>Chat about this case</button>}
      {onCall && <button className="link" onClick={onCall}>Call Turant</button>}<button className="link" onClick={onNew}>Start a new case</button></nav>}
  </main>;
}

function ContactOutcome({ step }: { step: MissionStep }) {
  const m = useMission()!;
  const c = m.record!;
  const [reference, setReference] = useState('');
  const [contactTime, setContactTime] = useState('');
  const r = step.recipient;
  const bank = r.channel === 'bank' ? blockChecklist(r.bank) : null;
  const url = r.channel === 'portal' ? 'https://cybercrime.gov.in' : r.channel === 'call1930' ? 'tel:1930'
    : bank?.contact?.numbers[0] ? 'tel:' + bank.contact.numbers[0].replace(/\s/g, '') : null;
  const label = r.channel === 'portal' ? 'Open cybercrime.gov.in' : r.channel === 'call1930' ? 'Open dialer for 1930' : 'Open dialer for ' + bank?.contact?.numbers[0];
  function outcome(busy: boolean) {
    const op = commandFor(c, 'record_outcome', step);
    op.args = { outcome: busy ? 'busy' : 'reported', ...(!busy && reference.trim() ? { reference: reference.trim() } : {}), ...(contactTime.trim() ? { contactTime: contactTime.trim() } : {}) };
    m.propose(op, 'Record ' + (busy ? 'a busy line' : 'your report') + ' for ' + recipientName(r) + (op.args.reference ? ', reference ' + op.args.reference : '') + (op.args.contactTime ? ', contacted ' + op.args.contactTime : '') + '?');
  }
  return <div className="space-y-2 border-t pt-3">
    {bank?.contact && <p>{bank.contact.purpose}. <a className="link" target="_blank" rel="noreferrer" href={bank.contact.url}>Official bank source</a> · checked {bank.contact.checked}</p>}
    {!url && <p>Use the number printed on your card or open your bank’s official app.</p>}
    {url && <button className={action} disabled={m.sessionOnly || m.busy || step.state === 'handoff_requested'}
      onClick={() => void m.execute(commandFor(c, 'request_handoff', step), () => window.location.assign(url))}>{label}</button>}
    <p>{states[step.state]}{step.contactTime ? ' · contacted ' + step.contactTime : ''}</p>
    <label className="block">Your {recipientName(r)} complaint reference (optional)
      <input className="line-input w-full" value={reference} maxLength={64} onChange={e => setReference(e.target.value)} /></label>
    <label className="block">When did you contact them? (optional)
      <input className="line-input w-full" value={contactTime} maxLength={64} onChange={e => setContactTime(e.target.value)} /></label>
    <div className="flex flex-wrap gap-2"><button className={action} onClick={() => outcome(false)}>I reported it</button>
      <button className={action} onClick={() => outcome(true)}>Line busy</button>
      {step.state === 'handoff_requested' && <button className={action} onClick={() => void m.execute({
        ...commandFor(c, 'record_outcome', step), args: { outcome: 'not_reported' },
      })}>I did not submit or reach anyone</button>}</div>
  </div>;
}
