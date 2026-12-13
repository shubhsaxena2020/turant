import { describe, expect, it } from 'vitest';
import { chatDebitDraft } from './singleDebit';
import { bankEmailLetter, buildPacket } from './filings';
import { missionSnapshot } from './missionLedger';
import { publish } from './case';
import { newReport } from './report';

const story = ['Someone took 10,000 rupees from my SBI account today at 10 am through a UPI request'];
const now = new Date('2026-12-13T08:30:00Z');

describe('chat debit draft', () => {
  const report = newReport('en-IN');
  it('builds a single disputed debit from what the person said in chat', () => {
    const draft = chatDebitDraft(report, story, 'typed', now)!;
    expect(draft.ledger.singleDebit).toBe(true);
    expect(draft.ledger.transactions[0].decision).toBe('disputed');
    expect(draft.ledger.narrative.join(' ')).toContain('took 10,000 rupees');
  });
  it('needs both the amount and the bank', () => {
    expect(chatDebitDraft(report, ['Someone took 10,000 rupees from my account'], 'typed', now)).toBeNull();
    expect(chatDebitDraft(report, ['I am worried about scams'], 'typed', now)).toBeNull();
  });
  it('never copies a secret code into the narrative', () => {
    const draft = chatDebitDraft(report, [...story, 'I told them the OTP 123456'], 'typed', now)!;
    expect(draft.ledger.narrative.join(' ')).not.toContain('123456');
  });
  it('writes a complete bank email from those facts', () => {
    const draft = chatDebitDraft(report, story, 'typed', now)!;
    const record = publish(null, 'c1', draft.fields, now, { baseRev: null, ledger: draft.ledger }).record;
    const snapshot = missionSnapshot(record)!;
    const recipient = { channel: 'bank' as const, bank: 'SBI' };
    const letter = bankEmailLetter(snapshot, recipient, buildPacket(snapshot, recipient, 'en'), 'Asha Rao');
    expect(letter.subject).toMatch(/10,000/);
    for (const part of ['The Branch Manager', 'Dear Sir/Madam', '10,000', 'Asha Rao', 'took 10,000 rupees', 'reverse', 'Acknowledge', 'RBI circular', 'Yours faithfully']) expect(letter.text).toContain(part);
  });
});
