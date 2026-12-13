import { describe, expect, it } from 'vitest';
import { emptyLedger, type MissionLedger } from './mission';
import { parseEvidence, reconcileEvidence, reviewEvidence, evidenceQuestions, recoveryChoices, evidenceTotals } from './evidence';
import alerts from './fixtures/evidence-alerts.txt?raw';
import csv from './fixtures/evidence-statement.csv?raw';
import fixture from './fixtures/mission-v1.json';

function disputeDebits(ledger: MissionLedger) {
  return ledger.transactions.filter(r => r.direction === 'debit')
    .reduce((result, row) => reviewEvidence(result, row.id, 'disputed'), ledger);
}

describe('offline evidence importer', () => {
  it.each([['text', alerts], ['csv', csv]] as const)('reconciles the four synthetic %s records through the ordinary parser', (kind, text) => {
    const ledger = parseEvidence({ kind, text });
    expect(ledger.evidence).toHaveLength(4);
    expect(ledger.transactions).toHaveLength(3);
    const [one, two, credit] = ledger.transactions;
    expect(one).toMatchObject({ amountMinor: 1000000, currency: 'INR', reference: { value: '000000000041' }, bank: 'SBI', rail: 'UPI', status: 'posted', decision: 'pending' });
    expect(one.sourceIds).toHaveLength(2);
    expect(one.sourceIds.every(id => one.origins.some(o => o.sourceId === id && o.field === 'reference' && o.location.includes('line')))).toBe(true);
    expect(two).toMatchObject({ amountMinor: 450000, reference: null });
    expect(credit).toMatchObject({ direction: 'credit', amountMinor: 80000, decision: 'excluded' });
    expect(evidenceTotals(ledger).grossMinor).toBe(0);
    const confirmed = disputeDebits(ledger);
    expect(evidenceTotals(confirmed)).toEqual(fixture.expected);
    expect(evidenceQuestions(confirmed)).toEqual(['Payment 2 has no transaction reference. You can continue without it.']);
    expect(evidenceTotals(reviewEvidence(confirmed, two.id, 'legitimate')).grossMinor).toBe(1000000);
    expect(evidenceTotals(confirmed)).toEqual(fixture.expected);
  });
  it('imports the shared v1 fixture as source inputs', () => {
    const ledger = fixture.snapshot.evidence.reduce((result, e) =>
      reconcileEvidence(result, parseEvidence({ text: e.excerpt, id: e.id, label: e.label })), emptyLedger());
    expect(ledger.transactions[0].sourceIds).toHaveLength(2);
    expect(evidenceTotals(disputeDebits(ledger))).toEqual(fixture.expected);
  });
  it('retains different strong IDs and does not auto-merge equal amounts without IDs', () => {
    const ledger = parseEvidence('SBI debited ₹5,000 at 10:01 UTR 000000000011\nSBI debited ₹5,000 at 10:02 UTR 000000000012\nSBI debited ₹5,000 at 10:02');
    expect(ledger.transactions).toHaveLength(3);
    expect(evidenceQuestions(ledger).join(' ')).toContain('separate payments');
    expect(evidenceTotals(disputeDebits(ledger)).grossMinor).toBe(1500000);
  });
  it('ingests a source once even after a user decision, preserving the stable row', () => {
    const first = disputeDebits(parseEvidence(alerts));
    expect(reconcileEvidence(first, parseEvidence(alerts))).toEqual(first);
    expect(reconcileEvidence(first, parseEvidence(alerts.trim().split('\n')[2]))).toEqual(first);
    expect(reconcileEvidence(first, parseEvidence(alerts.trim().split('\n').reverse().join('\n')))).toEqual(first);
  });
  it('retains a conflict from a later import, suspends disputed amount and permits explicit resolution', () => {
    const prior = disputeDebits(parseEvidence('SBI debited ₹500 UTR 000000000015'));
    const both = reconcileEvidence(prior, parseEvidence('SBI debited ₹550 UTR 000000000015'));
    const [one, two] = both.transactions;
    expect(both.transactions).toHaveLength(2);
    expect(evidenceQuestions(both)[0]).toMatch(/conflicting/);
    expect(evidenceTotals(reviewEvidence(both, one.id, 'disputed')).grossMinor).toBe(0);
    const chosen = reviewEvidence(reviewEvidence(both, two.id, 'excluded'), one.id, 'disputed');
    expect(evidenceTotals(chosen).grossMinor).toBe(50000);
    expect(evidenceTotals(prior).grossMinor).toBe(50000);
  });
  it('scopes strong IDs by direction, bank, account and original reference type', () => {
    const text = ['SBI A/c XX1234 debited ₹2 UTR 000000000015', 'SBI A/c XX2222 debited ₹2 UTR 000000000015',
      'ICICI A/c XX1234 debited ₹2 UTR 000000000015', 'SBI A/c XX1234 credited ₹2 UTR 000000000015',
      'SBI A/c XX1234 debited ₹2 RRN 000000000015', 'SBI debited ₹2 App ID 000000000015'].join('\n');
    expect(parseEvidence(text).transactions).toHaveLength(6);
  });
  it('keeps the Hindi digits, ambiguous local time and exact minor units traceable', () => {
    const [row] = parseEvidence('SBI A/c XX१२३४ से ₹१,००,०००.०५ डेबिट ०३/०४/२०२६ ०९:१५, यूटीआर ००००००००००४७').transactions;
    expect(row).toMatchObject({ amountMinor: 10000005, reference: { label: 'यूटीआर', value: '000000000047' }, time: { text: '03/04/2026 09:15', precision: 'minute' } });
  });
  it('requires an explicit link for recovery and unlinks when the debit is withdrawn', () => {
    const ledger = disputeDebits(parseEvidence('SBI paid Rs 500.25\nSBI credited Rs 43.05 refund\nSBI credited Rs 800.00'));
    const [debit, refund, credit] = ledger.transactions;
    expect(recoveryChoices(ledger, credit)).toEqual([]);
    expect(evidenceTotals(ledger)).toEqual({ grossMinor: 50025, recoveredMinor: 0, outstandingMinor: 50025 });
    const linked = reviewEvidence(ledger, refund.id, 'recovered', debit.id);
    expect(evidenceTotals(linked)).toEqual({ grossMinor: 50025, recoveredMinor: 4305, outstandingMinor: 45720 });
    const withdrawn = reviewEvidence(linked, debit.id, 'legitimate');
    expect(withdrawn.transactions[1].linkedDebitId).toBeUndefined();
    expect(evidenceTotals(withdrawn).outstandingMinor).toBe(0);
  });
  it('excludes balance, attempted debits, foreign currency and incidental credentials', () => {
    const ledger = parseEvidence('SBI debited USD 35; Avl Bal INR 10,000\nSBI debit failed for Rs 3,000\nSBI debit pending for Rs 500\nSBI debited INR 5.06 from account 123456789012. OTP 684291. Call 9998887776.');
    expect(ledger.transactions.map(r => [r.amountMinor, r.currency, r.status])).toEqual([[3500, 'USD', 'posted'], [300000, 'INR', 'failed'], [50000, 'INR', 'pending'], [506, 'INR', 'posted']]);
    expect(evidenceTotals(disputeDebits(ledger)).grossMinor).toBe(506);
    expect(JSON.stringify(ledger)).not.toMatch(/684291|9998887776|123456789012/);
  });
  it('never infers UTR from a complaint number, unknown digits or an incomplete reference', () => {
    const ledger = parseEvidence('HDFC debited INR 45. Complaint ref 000000000001\nHDFC debited INR 55. UTR 0012\nHDFC debited INR 78. Call 000000000043');
    expect(ledger.transactions.every(r => r.reference === null)).toBe(true);
  });
  it('asks for a labelled amount on unsupported headers, competing columns or malformed decimals', () => {
    expect(parseEvidence({ kind: 'csv', text: 'Date,Amount,Balance\n2026-12-01,20,50' }).issues[0]).toMatch(/Debit column/);
    expect(parseEvidence('Debit,Credit\n10,20').issues[0]).toMatch(/both/);
    expect(parseEvidence('Debit,Credit\n1.234,').transactions[0].amountMinor).toBeNull();
    expect(parseEvidence('Avl balance INR 25000').transactions).toEqual([]);
  });
  it.each([
    ['SBI A/c XX2222 available balance INR 90,000; debited INR 52.35; fee INR 10. UTR 000000000040', 5235],
    ['Charges INR 12. SBI A/c debited by INR 42.80; closing bal INR 2,300', 4280],
    ['SBI debited INR 63.20. Avl bal INR 75,200. UTR 000000000040', 6320],
    ['Avl bal ₹60,000. SBI credit card debited INR 1,800.00', 180000],
    ['SBI debited ₹90 and ₹25', null],
    ['SBI A/c debited. Available balance Rs. 1,23,456.00', null],
  ])('binds money to the payment role in %s', (source, expected) => {
    const row = parseEvidence(source).transactions[0];
    expect(row?.amountMinor).toBe(expected);
    if (source.includes('UTR')) expect(row?.reference?.value).toBe('000000000040');
  });
  it('preserves visible source-script snippets and exact physical locations in a wrapped alert', () => {
    const ledger = parseEvidence('SBI a/c XX१२३४ debited INR ७०.१५\nUTR: ००००००००००४०\nAvl bal INR ९,०००');
    expect(ledger.evidence[0].excerpt).toContain('७०.१५');
    expect(ledger.evidence[0].excerpt).toContain('००००००००००४०');
    const origins = ledger.transactions[0].origins;
    expect(origins.find(o => o.field === 'amountMinor')?.location).toMatch(/^line 1, /);
    expect(origins.find(o => o.field === 'reference')?.location).toMatch(/^line 2, /);
  });
  it('keeps two rows with the same reference apart when an unspecified account could match two known accounts', () => {
    const ledger = parseEvidence('SBI A/c XX1111 debited ₹100 UTR 000000000045\nSBI A/c XX2222 debited ₹100 UTR 000000000045\nSBI debited ₹100 UTR 000000000045');
    expect(ledger.transactions).toHaveLength(3);
  });
  it('locates the debit even when an earlier balance has exactly the same value', () => {
    const text = 'Avl bal INR 72. SBI debited INR 72.';
    const [row] = parseEvidence(text).transactions;
    const start = text.lastIndexOf('INR') + 1;
    expect(row.origins.find(o => o.field === 'amountMinor')?.location).toBe('line 1, characters ' + start + '–' + (start + 5));
  });
  it('replays the blind amounts from builder B with their missing recovery link', () => {
    const ledger = disputeDebits(parseEvidence('SBI से ₹३,२५०.५० डेबिट, UTR ०००००००००३०१\nSBI से ₹७९९.२५ डेबिट, RRN ०००००००००३०२\nSBI में ₹८०० जमा'));
    expect(evidenceTotals(ledger)).toEqual({ grossMinor: 404975, recoveredMinor: 0, outstandingMinor: 404975 });
    expect(ledger.transactions.map(r => r.reference)).toEqual([{ label: 'UTR', value: '000000000301' }, { label: 'RRN', value: '000000000302' }, null]);
  });
  it('retains the declared currency and its minor units without conversion', () => {
    const ledger = parseEvidence('Debit,Credit,Currency\n25,,JPY\n1.275,,KWD');
    expect(ledger.transactions.map(r => [r.currency, r.amountMinor])).toEqual([['JPY', 25], ['KWD', 1275]]);
    expect(evidenceTotals(disputeDebits(ledger)).grossMinor).toBe(0);
  });
});
