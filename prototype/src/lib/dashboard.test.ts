import { describe, expect, it } from 'vitest';
import { currentRevision, markStep, publish, recordCall } from './case';
import { dashboardCases, dashboardTotals, filterCases } from './dashboard';
import { emptyLedger, type Transaction } from './mission';
import { newReport, type Report } from './report';

function report(id: string, amount?: number, currency = 'INR', date = '2026-11-01') {
  const r = newReport('en-IN', { now: new Date(date) });
  r.id = id;
  r.ownerId = 'one';
  r.fields.bank = { value: 'State Bank of India', confidence: 1, source: 'edited' };
  if (amount !== undefined) r.fields.amount = { value: amount, currency, confidence: 1, source: 'edited' };
  return r;
}
function transaction(id: string, values: Partial<Transaction>): Transaction {
  return { id, sourceIds: [], origins: [], amountMinor: 150000, currency: 'INR', bank: 'HDFC', rail: null,
    direction: 'debit', status: 'posted', time: null, reference: null, decision: 'disputed', ...values };
}

describe('dashboard case list and outcomes', () => {
  it('joins drafts and orphan cases once, uses the current revision and sorts by creation', () => {
    const first = report('first', 600), draft = report('draft', 750, 'INR', '2026-11-03');
    const orphan = publish(null, 'orphan', first.fields, new Date('2026-11-02')).record;
    const old = publish(null, first.id, first.fields).record;
    const updated = publish(old, first.id, report('first', 900).fields).record;
    const cases = dashboardCases([first, draft, newReport('en-IN')], [orphan, updated]);
    expect(cases.map(c => [c.id, c.amount])).toEqual([['draft', 750], ['orphan', 600], ['first', 900]]);
  });
  it('searches banks and formatted or plain amounts alongside open and done filters', () => {
    const r = report('a', 25000);
    let c = publish(null, r.id, r.fields).record;
    c = markStep(markStep(recordCall(c, 'REF'), 'portal', true), 'bank', true);
    const cases = dashboardCases([r, report('b', 580)], [c]);
    expect(filterCases(cases, 'Done', '₹25,000').map(c => c.id)).toEqual(['a']);
    expect(filterCases(cases, 'Open', 'state bank').map(c => c.id)).toEqual(['b']);
    expect(filterCases(cases, 'All', '25000')).toHaveLength(1);
    expect(filterCases(cases, 'Open', '25,000')).toHaveLength(0);
    expect(dashboardTotals(cases, 'one')).toMatchObject({ done: 3, left: 0 });
  });
  it('distinguishes an explicit zero from missing money and keeps currencies separate', () => {
    const cases = dashboardCases([report('a', 0), report('b', 10.12, 'USD'), report('c')], []);
    expect(dashboardTotals(cases, 'one')).toMatchObject({ cases: 3, missingAmounts: 1,
      lost: [{ currency: 'INR', amount: 0 }, { currency: 'USD', amount: 10.12 }],
      blocked: null, held: null, recovered: null });
    expect(dashboardTotals([], null).lost).toEqual([]);
  });
  it('counts confirmed posted credits only once, capped at the linked disputed debit', () => {
    const r = report('recovery', 90000);
    const ledger = emptyLedger();
    ledger.transactions = [transaction('d', {}), transaction('credit', {
      direction: 'credit', decision: 'recovered', amountMinor: 200000, linkedDebitId: 'd' }),
      transaction('other', { direction: 'credit', decision: 'recovered', linkedDebitId: 'unrelated' })];
    const c = publish(null, r.id, r.fields, new Date(), { baseRev: null, ledger }).record;
    expect(dashboardTotals(dashboardCases([r], [c]), 'one')).toMatchObject({
      lost: [{ currency: 'INR', amount: 1500 }], recovered: 1500, blocked: null, held: null });
    currentRevision(c).ledger!.transactions[1].status = 'pending';
    expect(dashboardTotals(dashboardCases([r], [c]), 'one').recovered).toBeNull();
  });
  it('requires explicit inclusion for guest or older cases and excludes demos and another account', () => {
    const mine = report('mine', 100), demo = { ...report('demo', 10000), sample: true };
    const other = { ...report('other', 9000), ownerId: 'two' };
    const guest: Report = { ...report('guest', 25), ownerId: undefined };
    const cases = dashboardCases([mine, demo, other, guest], []);
    expect(dashboardTotals(cases, 'one').lost[0].amount).toBe(100);
    expect(dashboardTotals(cases, 'one', new Set(['guest', 'other', 'demo'])).lost[0].amount).toBe(125);
    expect(dashboardTotals(cases, null).lost[0].amount).toBe(25);
  });
  it('finishes a mission with all references saved even when an optional payment detail is missing', () => {
    const r = report('finished', 1500);
    const ledger = { ...emptyLedger(), transactions: [transaction('debit', { reference: null })] };
    const c = publish(null, r.id, r.fields, new Date(), { baseRev: null, ledger }).record;
    c.steps = c.steps.map(s => ({ ...s, status: s.key === 'call1930' ? 'reference_recorded' : 'done', ref: 'TEST' }));
    expect(dashboardCases([r], [c])[0]).toMatchObject({ status: 'Done', done: 3, left: 0, followUp: false });
  });
  it('keeps a pending acknowledgement and a correction open for follow-up', () => {
    const r = report('ref', 750);
    let c = recordCall(publish(null, r.id, r.fields).record, '');
    let cases = dashboardCases([r], [c]);
    expect(cases[0].next).toContain('reference');
    expect(dashboardTotals(cases, 'one')).toMatchObject({ followUps: 1, left: 3 });
    c = markStep(markStep(recordCall(c, '123'), 'bank', true), 'portal', true);
    c = publish(c, c.id, report(c.id, 800).fields).record;
    cases = dashboardCases([r], [c]);
    expect(cases[0]).toMatchObject({ status: 'Open', followUp: true, done: 3, left: 0 });
  });
});
