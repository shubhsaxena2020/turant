import { useRef, useState } from 'react';
import type { ActionKind, ActionProposal } from '../../lib/actionProposals';
import { handOffIfCurrent } from '../../lib/caseStore';
import type { FieldKey } from '../../lib/extract';
import { whatsappLink } from '../../lib/outputs';
import type { Fields } from '../../lib/report';
import { GuardedCopyButton } from '../GuardedCopyButton';
import { blockChecklist, calendarReminder, callDraft, complaintDraft, disputeDraft, familyMessage, reportRows } from './builders';
import type { ActionCardProps } from './useActionCards';

const titles: Record<ActionKind, string> = {
  fill_report: 'Add details to your report', call_1930: 'Call 1930', portal_complaint: 'Prepare your complaint',
  bank_dispute: 'Write to your bank', block_steps: 'Block affected payments', reminder: 'Set a follow-up reminder',
  share_family: 'Ask family for help', save_case: 'Save this case',
  mission: 'Review your recovery case',
};

function downloadCalendar(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'turant-follow-up.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function ActionCard({ proposal, fields, report, baseRev, onChange, onSave, onDismiss }: ActionCardProps & {
  proposal: ActionProposal; fields: Fields; onDismiss: () => void;
}) {
  const kind = proposal.kind;
  const [opened, setOpened] = useState(false);
  const [excluded, setExcluded] = useState<FieldKey[]>([]);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [shareFallback, setShareFallback] = useState(false);
  const [calendar] = useState(() => calendarReminder(report.id));
  const rows = reportRows(kind === 'fill_report' ? fields : report.fields);
  const chosen = rows.filter(r => !excluded.includes(r.key));
  const call = kind === 'call_1930' ? callDraft({ ...report, fields: { ...report.fields, ...fields } }) : null;
  const complaint = kind === 'portal_complaint' && opened ? complaintDraft(report) : null;
  const dispute = kind === 'bank_dispute' && opened ? disputeDraft(report) : null;
  const blocks = kind === 'block_steps' ? blockChecklist(proposal.bank || String(report.fields.bank?.value || '')) : null;
  const button = 'btn-main !w-auto !px-4 !py-2 text-sm';

  async function perform(work: () => void | Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFeedback('');
    try { await work(); }
    catch (e) { setFeedback(e instanceof Error ? e.message : 'The action could not be completed. Please try again.'); }
    finally { running.current = false; setBusy(false); }
  }

  async function handOff(url: string) {
    const result = await handOffIfCurrent(report.id, baseRev, () => window.location.assign(url));
    if (result.status !== 'copied') setFeedback('Review the current case before using this draft.');
  }
  function copy(text: string, label: string) {
    return <GuardedCopyButton caseId={report.id} rev={baseRev} text={text} label={label} doneLabel="Copied" variant="link" lang="en-IN" />;
  }
  function fill() {
    const next = { ...report.fields };
    for (const { key } of chosen) next[key] = fields[key];
    onChange({ ...report, fields: next, conflicts: report.conflicts.filter(c => !chosen.some(r => r.key === c.field)), updatedAt: new Date().toISOString() });
    onDismiss();
  }
  const family = (
    <div className="space-y-2">
      <p>{familyMessage}</p>
      {typeof navigator.share === 'function' && !shareFallback ? (
        <button className={button} disabled={busy} onClick={() => void perform(async () => {
          try { await navigator.share({ text: familyMessage }); }
          catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setShareFallback(true); }
        })}>Choose who to share with</button>
      ) : <a className="link" href={whatsappLink(familyMessage)} target="_blank" rel="noopener noreferrer">Open WhatsApp with this message</a>}
    </div>
  );

  return (
    <section className="action-card my-3 space-y-3 p-4" aria-label={titles[kind]} data-action={kind}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold text-ink">{titles[kind]}</h2>
        <button className="link-quiet text-sm" onClick={onDismiss} disabled={busy} aria-label={'Dismiss: ' + titles[kind]}>Dismiss</button>
      </div>
      {kind === 'fill_report' && <>
        <p>{rows.length ? 'Choose the details to add or correct.' : 'No new details to confirm. You can type a missing detail in your own words.'}</p>
        {rows.map(r => <label key={r.key} className="flex items-start gap-2">
          <input type="checkbox" className="mt-2" checked={!excluded.includes(r.key)} onChange={e => setExcluded(
            e.target.checked ? excluded.filter(k => k !== r.key) : [...excluded, r.key])} />
          <span className="break-words">{r.label} · {r.value}<small className="block text-muted">from your words</small></span>
        </label>)}
        <button className={button} disabled={!chosen.length} onClick={fill}>Confirm selected details</button>
      </>}
      {call && <>
        <p>Use this script when the helpline answers.</p><p className="text-ink">{call.text}</p>
        <a className={button} href={call.url}>Open dialer for 1930</a>
      </>}
      {kind === 'portal_complaint' && (complaint ? <>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open the national cybercrime portal and choose the financial fraud reporting option.</li>
          <li>Enter the details you know and paste your complaint.</li>
          <li>Review and submit it yourself on the portal. Keep the acknowledgement number.</li>
        </ol>
        <p className="whitespace-pre-line break-words">{complaint.text}</p>{copy(complaint.text, 'Copy complaint')}
        {complaint.rows.map(r => <div key={r.key} className="border-t border-hair pt-2">
          <span>{r.label} · {r.value}</span>{copy(r.value, 'Copy ' + r.label.toLowerCase())}
        </div>)}
        <a className="link" href={complaint.url} target="_blank" rel="noopener noreferrer">Open cybercrime.gov.in</a>
      </> : <>
        <p>Build a draft from the details you have confirmed. You can copy it and submit it on the official portal.</p>
        <button className={button} onClick={() => setOpened(true)}>Prepare complaint draft</button>
      </>)}
      {kind === 'bank_dispute' && (dispute ? <>
        <p className="font-medium">{dispute.subject}</p><p className="whitespace-pre-line break-words">{dispute.text}</p>
        {copy(dispute.text, 'Copy bank letter')}
        <p>Add your bank’s official email address in your mail app and review the draft before sending.</p>
        <button className={button} disabled={busy} onClick={() => void perform(() => handOff(dispute.url))}>Open email draft</button>
      </> : <>
        <p>Prepare a dispute letter using your confirmed transaction details.</p>
        <button className={button} onClick={() => setOpened(true)}>Prepare bank letter</button>
      </>)}
      {blocks && (opened ? <>
        <p>Contact {blocks.bank} through the official app or the number on the back of your card.</p>
        {blocks.contact && <p>{blocks.bank}, {blocks.contact.purpose}: {blocks.contact.numbers.join(' or ')}<br />
          <a className="link" href={blocks.contact.url} target="_blank" rel="noopener noreferrer">Official contact page</a> · checked {blocks.contact.checked}</p>}
        {blocks.steps.map(step => <label key={step} className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-5 w-5 shrink-0" />{step}</label>)}
      </> : <>
        <p>Review how to ask {blocks.bank} to block UPI, cards and net banking. You mark each step yourself.</p>
        <button className={button} onClick={() => setOpened(true)}>Show blocking checklist</button>
      </>)}
      {kind === 'reminder' && <>
        <p>Check complaint status on {calendar.due.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}. Import the downloaded reminder into your calendar.</p>
        <button className={button} onClick={() => { downloadCalendar(calendar.text); setOpened(true); }}>Download calendar reminder</button>
        {opened && <details><summary>Share a message with family</summary>{family}</details>}
      </>}
      {kind === 'share_family' && family}
      {kind === 'save_case' && <>
        <p>Save these confirmed details in Past complaints on this device.</p>
        {rows.length ? <ul>{rows.map(r => <li key={r.key}>{r.label} · {r.value}</li>)}</ul> : <p>Confirm at least one report detail first.</p>}
        <button className={button} disabled={busy || !rows.length} onClick={() => void perform(async () => {
          await onSave(report); setFeedback('Case saved on this device.');
        })}>Save case on this device</button>
      </>}
      {feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
