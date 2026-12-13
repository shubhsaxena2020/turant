import { useId, useState } from 'react';
import { canDispute, correctEvidenceReference, currencyDigits, enterPayment, evidenceQuestions, evidenceTotals, parseDebitProof, parseEvidence,
  reconcileEvidence, recoveryChoices, REFERENCE_LABELS, reviewEvidence } from '../lib/evidence';
import type { EvidenceReviewProps, MissionLedger, Transaction } from '../lib/mission';
import sample from '../lib/fixtures/evidence-alerts.txt?raw';
import { EvidenceImage } from './EvidenceImage';
import { supplementDebit } from '../lib/singleDebit';
import { AndroidEvidence } from './AndroidEvidence';
import { groupDigits } from '../lib/format';

const inputClass = 'mt-1 block w-full rounded-lg border border-line bg-white p-2 text-base text-ink';
const buttonClass = 'min-h-11 rounded-lg border border-line px-3 py-2 text-base font-semibold text-ink';
const amountFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 });
function money(minor: number, currency: string | null = 'INR') {
  return (currency === 'INR' ? '₹' : (currency ?? 'Unknown currency') + ' ') + amountFormat.format(minor / 10 ** currencyDigits(currency));
}
function rowName(row: Transaction) {
  return row.amountMinor === null ? 'Amount unclear' : money(row.amountMinor, row.currency);
}

/** All changes are draft callbacks. The parent owns case identity, revision
 * confirmation and durable storage. No receipt or file leaves this component. */
export function EvidenceReview({ ledger, onChange }: EvidenceReviewProps) {
  const [mode, setMode] = useState<'text' | 'csv' | 'manual' | 'image'>('text');
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('');
  const [manualKey, setManualKey] = useState(0);
  const id = useId();
  const supplement = ledger.singleDebit === true && ledger.transactions.length === 1;
  const add = (incoming: MissionLedger) => {
    if (!incoming.transactions.length) { setNotice(incoming.issues.join(' ')); return false; }
    if (supplement && (mode === 'image' || mode === 'text')) {
      const next = supplementDebit(ledger, incoming);
      if (!next) { setNotice('Check that the proof matches this payment and shows a missing UTR or time. Use manual entry or CSV to review additional payments.'); return false; }
      onChange(next);
      setText('');
      const row = next.transactions[0];
      setNotice('Review this payment: ' + [row.reference?.value, row.time?.text].filter(Boolean).join(', ') + '. Confirm case details to save.');
      return true;
    }
    const next = reconcileEvidence(ledger, incoming);
    const added = next.evidence.length - ledger.evidence.length;
    if (added) onChange(next);
    setNotice(added ? added + (added === 1 ? ' source added for review.' : ' sources added for review.') + (incoming.issues.length ? ' ' + incoming.issues.join(' ') : '')
      : 'This source is already in your review.');
    setText('');
    return true;
  };
  const paste = () => {
    if (mode !== 'text' && mode !== 'csv') return;
    add(supplement && mode === 'text' ? parseDebitProof(text) : parseEvidence({ text, kind: mode, label: text === sample ? 'Fictional sample alert' : undefined }));
  };
  const totals = evidenceTotals(ledger);
  const questions = evidenceQuestions(ledger);
  return <section className="space-y-3" aria-labelledby={id} data-testid="evidence-review">
    <h3 id={id} className="text-lg font-semibold text-ink">Review payment evidence</h3>
    <AndroidEvidence onAdd={add} />
    <label className="block text-label text-muted">Evidence source
      <select className={inputClass} value={mode} onChange={e => { setMode(e.target.value as typeof mode); setNotice(''); setText(''); }}>
        <option value="text">Payment alerts</option><option value="csv">Bank CSV</option><option value="manual">Enter a posted payment</option><option value="image">Review a receipt image</option>
      </select>
    </label>
    {mode === 'image' ? <EvidenceImage onAdd={add} supplement={supplement} /> : mode === 'manual' ? <ManualPayment key={manualKey} onAdd={fields => {
      const incoming = enterPayment(fields, 'manual-' + (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)));
      if (add(incoming)) setManualKey(k => k + 1);
    }} /> : <>
      <label className="block text-label text-muted">{mode === 'csv' ? 'Paste CSV with separate Debit and Credit columns (INR unless labelled)' : 'Paste your bank or payment alerts. Separate messages with a new line.'}
        <textarea className={inputClass} rows={4} value={text} onChange={e => setText(e.target.value)} />
      </label>
      {mode === 'csv' && <label className="block text-label text-muted">Or open a CSV file on this device
        <input className="block max-w-full py-2" type="file" accept=".csv,text/csv" onChange={async e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.size > 64000) { setNotice('Choose a CSV under 64 KB or paste the relevant rows.'); return; }
          try { setText(await file.text()); setNotice('Review the CSV, then choose Read evidence.'); }
          catch { setNotice('This file could not be read. Paste the relevant CSV rows.'); }
        }} />
      </label>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} disabled={!text.trim()} onClick={paste}>Read evidence</button>
        {mode === 'text' && <button type="button" className={buttonClass} onClick={() => { setText(sample); setNotice('Fictional sample loaded. Choose Read evidence to review it.'); }}>Try fictional alerts</button>}
      </div>
    </>}
    {notice && <p role="status" className="text-base">{notice}</p>}
    {ledger.transactions.length > 0 && <>
      <p className="rounded-lg bg-canvas p-3 text-base" aria-live="polite">
        Disputed <strong>{money(totals.grossMinor)}</strong> · Recovered {money(totals.recoveredMinor)} · Outstanding <strong>{money(totals.outstandingMinor)}</strong>
      </p>
      {questions[0] && <p className="text-base">{questions[0]}</p>}
      <ol className="space-y-3">{ledger.transactions.map((row, index) =>
        <EvidenceRow key={row.id} row={row} index={index} ledger={ledger} onChange={onChange} />)}</ol>
    </>}
  </section>;
}

function ManualPayment({ onAdd }: { onAdd: (fields: Parameters<typeof enterPayment>[0]) => void }) {
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState<'debit' | 'credit'>('debit');
  const [bank, setBank] = useState('');
  const [referenceLabel, setLabel] = useState('UTR');
  const [reference, setReference] = useState('');
  return <div className="space-y-2">
    <label className="block">Posted payment type<select className={inputClass} value={direction} onChange={e => setDirection(e.target.value as typeof direction)}>
      <option value="debit">Money sent</option><option value="credit">Money received</option>
    </select></label>
    <label className="block">Amount in rupees<input className={inputClass} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
    <label className="block">Bank (optional)<input className={inputClass} maxLength={70} value={bank} onChange={e => setBank(e.target.value)} /></label>
    <ReferenceFields label={referenceLabel} value={reference} onLabel={setLabel} onValue={setReference} />
    <button className={buttonClass} type="button" disabled={!amount.trim()} onClick={() => onAdd({ amount, direction, bank, referenceLabel, reference })}>Add payment for review</button>
  </div>;
}

function ReferenceFields({ label, value, onLabel, onValue }: { label: string; value: string; onLabel: (v: string) => void; onValue: (v: string) => void }) {
  return <div className="flex flex-wrap gap-2">
    <label className="min-w-0 flex-1">Reference label<select className={inputClass} value={label} onChange={e => onLabel(e.target.value)}>
      {REFERENCE_LABELS.map(l => <option key={l}>{l}</option>)}
    </select></label>
    <label className="min-w-0 flex-1">Reference value<input className={inputClass} value={value} maxLength={40} autoComplete="off" onChange={e => onValue(e.target.value)} /></label>
  </div>;
}

function EvidenceRow({ ledger, onChange, row, index }: EvidenceReviewProps & { row: Transaction; index: number }) {
  const [edit, setEdit] = useState(false);
  const [label, setLabel] = useState('UTR');
  const [value, setValue] = useState('');
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState('');
  const choices = recoveryChoices(ledger, row);
  const decide = (decision: Transaction['decision'], link?: string) => {
    const next = reviewEvidence(ledger, row.id, decision, link);
    if (next === ledger) { setMessage('Check the conflicting source records and exclude the incorrect one first.'); return; }
    onChange(next); setMessage('');
  };
  return <li className="rounded-xl border border-line p-3">
    <p className="font-semibold">Payment {index + 1} · {rowName(row)} · {row.direction}</p>
    <p className="break-words text-base">{[row.bank, row.rail, row.time?.text, row.status, row.decision].filter(Boolean).join(' · ')}</p>
    <p className="break-all text-base">{row.reference ? <>{row.reference.label}{' '}
      <bdi className="tabular-nums">{/^\d{12}$/.test(row.reference.value) ? groupDigits(row.reference.value) : row.reference.value}</bdi>
    </> : 'Transaction reference missing'}</p>
    <div className="my-2 flex flex-wrap gap-2">
      {canDispute(row) && <button type="button" className={buttonClass} aria-pressed={row.decision === 'disputed'} onClick={() => decide('disputed')}>Dispute this debit</button>}
      {row.direction === 'debit' && <button type="button" className={buttonClass} aria-pressed={row.decision === 'legitimate'} onClick={() => decide('legitimate')}>This payment was mine</button>}
      <button type="button" className={buttonClass} aria-pressed={row.decision === 'excluded'} onClick={() => decide('excluded')}>Exclude from dispute</button>
    </div>
    {row.direction === 'credit' && choices.length > 0 && <div className="my-2">
      <label>Recovered payment<select className={inputClass} value={target || row.linkedDebitId || ''} onChange={e => setTarget(e.target.value)}>
        <option value="">Choose the debit this credit repays</option>
        {choices.map(r => <option key={r.id} value={r.id}>Payment {ledger.transactions.findIndex(x => x.id === r.id) + 1} · {rowName(r)}</option>)}
      </select></label>
      <button className={buttonClass} type="button" disabled={!choices.some(r => r.id === target)} onClick={() => decide('recovered', target)}>Confirm recovery link</button>
    </div>}
    <details className="my-2"><summary className="cursor-pointer text-label font-semibold">Show {row.sourceIds.length === 1 ? 'source' : row.sourceIds.length + ' sources'}</summary>
      {row.sourceIds.map(id => {
        const s = ledger.evidence.find(item => item.id === id);
        if (!s) return null;
        return <div key={id} className="my-2 text-base"><p className="font-semibold">{s.label} · {s.location}</p>
          <p className="break-words">{s.excerpt}</p>
          <p className="text-label text-muted">{row.origins.filter(o => o.sourceId === id && (o.field === 'amountMinor' || o.field === 'reference'))
            .map(o => (o.field === 'amountMinor' ? 'Amount' : 'Reference') + ' · ' + o.location + ' (' + o.status + ')').join(' / ')}</p>
        </div>;
      })}
    </details>
    <button type="button" className={buttonClass} aria-expanded={edit} onClick={() => {
      setEdit(!edit); setMessage(''); setValue(row.reference?.value ?? '');
      setLabel(REFERENCE_LABELS.find(l => l.toLowerCase() === row.reference?.label.toLowerCase()) ?? 'UTR');
    }}>{edit ? 'Close reference editor' : row.reference ? 'Correct reference' : 'Add reference'}</button>
    {edit && <div className="my-2 space-y-2">
      <ReferenceFields label={label} value={value} onLabel={setLabel} onValue={setValue} />
      <button type="button" className={buttonClass} disabled={!value.trim()} onClick={() => {
        const next = correctEvidenceReference(ledger, row.id, label, value);
        if (!next) { setMessage('Check the label and complete reference against the original. A reference already used by another debit needs review.'); return; }
        onChange(next); setEdit(false); setMessage('Updated in this draft.');
      }}>Use this reference</button>
    </div>}
    {message && <p role="status">{message}</p>}
  </li>;
}
