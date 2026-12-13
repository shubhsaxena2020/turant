import { expect, it } from 'vitest';
import { currentRevision, publish } from './case';
import { parseDebitProof, parseEvidence } from './evidence';
import { buildPacket } from './filings';
import { applyCommand, commandFor, missionSteps, planNext } from './missionCommands';
import { missionSnapshot } from './missionLedger';
import { parseMissionTurn } from './missionSpeech';
import { newReport } from './report';
import { portalGuide, singleDebitDraft, supplementDebit, supportedNoteFields } from './singleDebit';

const now = new Date('2026-12-13T06:30:00Z');
const report = newReport('en-IN');
const story = '₹12,000 SBI se gaye, link click kiya tha, 20 minute pehle';
function fresh(text = story) {
  const { fields, ledger } = singleDebitDraft(report, text, 'voice', now)!;
  return publish(null, report.id, fields, now, { baseRev: null, ledger }).record;
}

it('builds a sourced one-row local draft from the spoken report with optional UTR', () => {
  const c = fresh(), s = missionSnapshot(c)!;
  expect(s.transactions).toHaveLength(1);
  expect(s.transactions[0]).toMatchObject({ amountMinor: 1200000, bank: 'SBI', decision: 'disputed', reference: null });
  expect(s.narrative).toContain('I clicked a link.');
  expect(s.fields.time?.value).toBe('2026-12-13T06:10:00.000Z');
  expect(missionSteps(c).map(s => s.recipient.channel)).toEqual(['block', 'call1930', 'portal', 'bank', 'followup']);
  expect(planNext(c).reason).toMatch(/Block.*1930/);
  for (const text of ['I almost lost ₹12,000', 'I lost ₹1000 and ₹2000', 'I did not lose ₹1000', 'I lost $100']) {
    expect(singleDebitDraft(report, text, 'voice')).toBeNull();
  }
});

it('saves outcomes per channel, resumes the guide, and versions references in the bank letter', () => {
  let c = fresh();
  c = publish(c, c.id, currentRevision(c).fields, now, { baseRev: c.currentRev, trailLeads: { receiptBank: 'Fixture Bank' } }).record;
  function say(text: string) {
    const turn = parseMissionTurn(c, text, currentRevision(c).ledger!.transactions)!;
    expect(turn.command, text).toBeDefined();
    const result = applyCommand(c, turn.command!, now);
    expect(result.receipt.status).toBe('applied');
    c = result.record;
  }
  say("couldn't get through");
  expect(missionSteps(c)[0]).toMatchObject({ state: 'busy', recordedAt: now.toISOString() });
  expect(planNext(c).step?.id).toBe('call1930');
  say('reference number is zero zero one two three');
  const before = c.currentRev;
  expect(missionSnapshot(c)?.filingReferences).toEqual({ call1930: '00123' });
  say('next');
  expect(missionSteps(structuredClone(c)).find(s => s.id === 'portal')?.portalField).toBe(1);
  say('portal number is DEMO-0042');
  expect(missionSnapshot(c, before)?.filingReferences?.portal).toBeUndefined();
  const s = missionSnapshot(c)!;
  expect(buildPacket(s, { channel: 'bank', bank: 'SBI' }).draft).toContain('Beneficiary bank: Fixture Bank');
  expect(buildPacket(s, { channel:'bank', bank:'SBI' }).draft).toMatch(/1930 acknowledgement supplied by me: 00123[\s\S]*Portal acknowledgement supplied by me: DEMO-0042/);
  expect(portalGuide(s).find(f => f.label === '12-digit transaction ID or UTR')?.value).toBe('');
  expect(applyCommand(c, commandFor(c, 'next_field', missionSteps(c)[0])).receipt.status).toBe('blocked');
  const secret = parseMissionTurn(c, 'OTP123456', s.transactions, missionSteps(c).find(step => step.id === 'portal'));
  expect(secret?.command).toBeUndefined();
  expect(secret?.message).not.toContain('123456');
});

it('fills only missing proof fields on a matching posted debit and keeps its identity', () => {
  const ledger = currentRevision(fresh('I lost ₹12,000 from SBI')).ledger!;
  const sms = 'SBI debited INR 12000 on 12/12/2026 at 10:45. UTR 000000000041.';
  const enhanced = supplementDebit(ledger, parseEvidence(sms))!;
  expect(enhanced.transactions).toHaveLength(1);
  expect(enhanced.transactions[0]).toMatchObject({ id: ledger.transactions[0].id, reference: { value: '000000000041' }, time: { text: expect.stringContaining('10:45') } });
  for (const bad of [sms.replace('12000', '11000'), sms.replace('debited', 'credited'), sms.replace('SBI', 'HDFC')]) {
    expect(supplementDebit(ledger, parseEvidence(bad))).toBeNull();
  }
  expect(supplementDebit(enhanced, parseEvidence(sms))).toBeNull();
  expect(supplementDebit(ledger, parseDebitProof('UTR: ००००००००००४१'))?.transactions[0].reference?.value).toBe('000000000041');
  expect(supplementDebit(ledger, parseDebitProof('Complaint number 000000000041'))).toBeNull();
});

it('keeps the app, rail and scam type distinct, and never relabels an app ID as a UTR', () => {
  const snap = missionSnapshot(fresh('I lost ₹18,450.75 from HDFC using PhonePe after a fake KYC call 15 minutes ago'))!;
  expect(snap.transactions[0]).toMatchObject({ amountMinor:1845075, paymentApp:'PhonePe', rail:null, scamType:'fake_kyc' });
  snap.transactions[0].reference = { label:'App ID', value:'000000000123' };
  expect(portalGuide(snap).find(f => f.label === '12-digit transaction ID or UTR')?.value).toBe('');
  expect(singleDebitDraft(report, 'I lost 5000 and 1500 rupees', 'voice')).toBeNull();
  const withAck = 'I lost ₹12,000 from SBI. My 1930 complaint reference number is 000000000041.';
  expect(missionSnapshot(fresh(withAck))!.transactions[0].reference).toBeNull();
  expect(missionSnapshot(fresh(withAck + ' My UTR is 0000 0000 0042.'))!.fields.utr?.value).toBe('000000000042');
});

it('uses earlier brain notes only for details grounded in the speaker’s own words', () => {
  const facts = supportedNoteFields(['I used PhonePe with HDFC, UTR 000000000041.'], ['I used PhonePe with SBI'], report, 'voice', now);
  expect(facts.paymentApp?.value).toBe('PhonePe');
  expect(facts.utr).toBeUndefined();
  expect(facts.bank).toBeUndefined();
});
