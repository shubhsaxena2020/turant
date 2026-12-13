import { useMemo, useState } from 'react';
import type { CaseAgent } from '../lib/caseAgents';
import { chatDebitDraft } from '../lib/singleDebit';
import type { Report, Source } from '../lib/report';
import { formatINR } from '../lib/format';
import { useMission } from './MissionController';

const actions: { agent: CaseAgent; label: string; hint: string }[] = [
  { agent: 'email', label: 'Draft bank email', hint: 'A complete dispute email you can edit, then send or open in your mail app.' },
  { agent: 'portal', label: 'File complaint on portal', hint: 'Fills the cybercrime complaint form on this laptop. You enter the OTP and captcha and press the final submit.' },
  { agent: 'phone', label: 'Call bank', hint: 'Practice call to the bank helpline menu, with your case summary.' },
  { agent: 'trail', label: 'Trace money', hint: 'Public checks on where the money went.' },
];

/** Shown in chat once the person has said enough (amount and bank) for the real agents to work from. Nothing runs until a tap. */
export function ChatAgents({ report, words, source }: { report: Report; words: string[]; source: Source }) {
  const m = useMission();
  const [note, setNote] = useState('');
  const draft = useMemo(() => words.length ? chatDebitDraft(report, words, source) : null, [report, words, source]);
  if (!m || m.record || !draft) return null;
  const amount = draft.fields.amount, bank = draft.fields.bank, time = draft.fields.time;
  const facts = [amount && formatINR(Number(amount.value)), bank && String(bank.value), time && new Date(String(time.value)).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })].filter(Boolean).join(' · ');
  return <section className="action-card my-3 space-y-3 p-4" aria-label="Turant can do this for you" data-testid="chat-agents">
    <h2 className="font-semibold text-ink">Turant can do this for you</h2>
    <p className="text-sm text-muted">From what you told me: {facts}. Pick a task. You review everything first and nothing is sent or filed until you tap yes.</p>
    <ul className="grid gap-2 sm:grid-cols-2">
      {actions.map(a => <li key={a.agent}>
        <button className="btn-line !block !w-full !px-3 !py-2 text-left" disabled={m.busy} aria-label={a.label}
          onClick={() => void m.startAgent(a.agent, words, source).then(setNote)}>
          <span className="block">{a.label}</span><small className="block font-normal text-muted">{a.hint}</small>
        </button>
      </li>)}
    </ul>
    {note && <p role="status">{note}</p>}
  </section>;
}
