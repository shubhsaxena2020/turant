import { expect, it } from 'vitest';
import { currentRevision, publish } from './case';
import { parseDebitProof, parseEvidence, reviewEvidence } from './evidence';
import { buildPacket } from './filings';
import { applyCommand, commandFor, missionSteps, planNext } from './missionCommands';
import { missionSnapshot } from './missionLedger';
import { parseMissionTurn } from './missionSpeech';
import { newReport } from './report';
import { portalGuide, reviewPaymentStory, singleDebitDraft, supplementDebit, supportedNoteFields } from './singleDebit';
import { applyHeard } from './conversation';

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

it('requires row review when two payments are spoken together, and keeps each bank, app and UTR with its amount', () => {
  const story = 'I lost 1250 rupees from Axis Bank through PhonePe. I lost 3900 rupees from SBI through Paytm, UTR 000000000041.';
  expect(singleDebitDraft(report, story, 'voice', now)).toBeNull();
  expect(applyHeard(report, story, 'en-IN', 'voice')).toBe(report);
  const review = reviewPaymentStory(report, story, 'voice', undefined, now)!;
  expect(review.transactions).toMatchObject([
    { amountMinor: 125000, bank: 'Axis Bank', paymentApp: 'PhonePe', reference: null, decision: 'pending' },
    { amountMinor: 390000, bank: 'SBI', paymentApp: 'Paytm', reference: { value: '000000000041' }, decision: 'pending' },
  ]);
  expect(new Set(review.transactions.map(r => r.id)).size).toBe(2);
  expect(review.singleDebit).toBeUndefined();
  expect(reviewPaymentStory(report, story, 'voice', review, now)).toBe(review);
});

it('stages a second turn alongside the first payment without inheriting its identifiers or changing the saved case', () => {
  const original = fresh('I lost ₹1250 from Axis Bank through PhonePe. UTR 000000000041.');
  const snapshot = currentRevision(original);
  const earlier = { ...report, fields: snapshot.fields };
  const second = 'मेरे SBI अकाउंट से 5000 रुपए कट गए, KYC अपडेट के नाम पे कॉल आया था.';
  const draft = reviewPaymentStory(earlier, second, 'voice', snapshot.ledger, now)!;
  expect(snapshot.ledger!.transactions).toHaveLength(1);
  expect(applyHeard(earlier, second, 'en-IN', 'voice')).toBe(earlier);
  expect(draft.transactions[1]).toMatchObject({ bank: 'SBI', amountMinor: 500000, reference: null, decision: 'pending' });
  expect(draft.transactions[1].paymentApp).toBeUndefined();
  const reviewed = reviewEvidence(draft, draft.transactions[1].id, 'disputed');
  const saved = publish(original, original.id, earlier.fields, now, { baseRev: 1, ledger: reviewed }).record;
  expect(currentRevision(saved).fields.amount?.value).toBe(6250);
  for (const key of ['bank', 'utr', 'paymentApp', 'scamType'] as const) expect(currentRevision(saved).fields[key]).toBeUndefined();
});

it('keeps a self-correction on its payment and excludes a credit from suggested debits', () => {
  const corrected = 'I lost 5000, no sorry, 4500 rupees from Axis Bank through PhonePe.';
  expect(reviewPaymentStory(report, corrected, 'voice', undefined, now)).toBeNull();
  expect(singleDebitDraft(report, corrected, 'voice', now)?.fields.amount?.value).toBe(4500);
  const story = 'I lost Rs. 1000 from SBI. Actually it was Rs. 1500 via Google Pay. I lost 700 rupees from Kotak. My balance was Rs. 8000. Then I was credited Rs. 400.';
  const review = reviewPaymentStory(report, story, 'voice', undefined, now)!;
  expect(review.transactions.map(row => row.amountMinor)).toEqual([150000,70000]);
  expect(review.transactions[0].paymentApp).toBe('Google Pay');
});

it('separates equal debits from different banks and holds an ambiguous clause for manual review', () => {
  const { fields } = singleDebitDraft(report, 'I lost ₹500 from SBI using PhonePe.', 'voice', now)!;
  const earlier = { ...report, fields };
  const second = 'I lost ₹500 from Axis Bank. I used Paytm.';
  expect(applyHeard(earlier, second, 'en-IN', 'voice')).toBe(earlier);
  const review = reviewPaymentStory(earlier, second, 'voice', undefined, now)!;
  expect(review.transactions).toMatchObject([
    { bank: 'SBI', amountMinor: 50000, paymentApp: 'PhonePe' },
    { bank: 'Axis Bank', amountMinor: 50000, paymentApp: 'Paytm' },
  ]);
  const unclear = 'I lost ₹500 from SBI also ₹700 from Axis Bank';
  expect(singleDebitDraft(report, unclear, 'typed', now)).toBeNull();
  expect(reviewPaymentStory(report, unclear, 'typed', undefined, now)?.transactions).toEqual([]);
  expect(applyHeard(report, unclear, 'en-IN', 'typed')).toBe(report);
  expect(reviewPaymentStory(report, 'The book costs ₹500. The bag costs ₹700.', 'typed')).toBeNull();
});

it('separates comma-delimited amounts with their banks when the speaker omits the currency word', () => {
  const story = 'I lost 1250 from Axis Bank through PhonePe, 3900 from SBI through Paytm.';
  expect(singleDebitDraft(report, story, 'voice', now)).toBeNull();
  const review = reviewPaymentStory(report, story, 'voice', undefined, now);
  expect(review?.transactions).toMatchObject([
    { amountMinor: 125000, bank: 'Axis Bank', paymentApp: 'PhonePe' },
    { amountMinor: 390000, bank: 'SBI', paymentApp: 'Paytm' },
  ]);
});

it('keeps a bank-only second payment and a repeated charge out of the single-amount script', () => {
  const original = fresh('I lost ₹500 from SBI using PhonePe.');
  const { fields, ledger } = currentRevision(original);
  const earlier = { ...report, fields };
  const bankOnly = 'The other payment was from HDFC Bank.';
  expect(applyHeard(earlier, bankOnly, 'en-IN', 'typed')).toBe(earlier);
  const review = reviewPaymentStory(earlier, bankOnly, 'typed', ledger, now)!;
  expect(review.transactions).toEqual(ledger!.transactions);
  expect(review.issues.join(' ')).toMatch(/each unclear payment separately/);
  const twice = 'My SBI account was debited ₹500 twice.';
  expect(applyHeard(report, twice, 'en-IN', 'voice')).toBe(report);
  expect(singleDebitDraft(report, twice, 'voice', now)).toBeNull();
  expect(reviewPaymentStory(report, twice, 'voice', undefined, now)?.transactions).toEqual([]);
});

it('stages an explicit amount-only correction against the original debit and preserves its evidence', () => {
  const original = fresh('I lost ₹500 from SBI using PhonePe. UTR 000000000041.');
  const { fields, ledger } = currentRevision(original);
  const draft = reviewPaymentStory({ ...report, fields }, 'Actually the amount was ₹550.', 'voice', ledger, now)!;
  expect(ledger!.transactions[0].amountMinor).toBe(50000);
  expect(draft.transactions).toHaveLength(1);
  expect(draft.transactions[0]).toMatchObject({ id: ledger!.transactions[0].id, amountMinor: 55000, bank: 'SBI',
    paymentApp: 'PhonePe', reference: { value: '000000000041' } });
  expect(draft.evidence).toHaveLength(2);
});
