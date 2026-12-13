import { describe, expect, it } from 'vitest';
import fixture from './fixtures/mission-v1.json';
import { buildAmendment, buildPacket, filingBanks } from './filings';
import type { MissionSnapshot, Recipient, Transaction } from './mission';

const sample = () => structuredClone(fixture.snapshot) as MissionSnapshot;
const bank: Recipient = { channel: 'bank', bank: 'SBI' };
const portal: Recipient = { channel: 'portal' };

describe('documents from a confirmed revision', () => {
  it.each([bank, portal])('compiles both debits once, keeps the blank ID and links the proof for $channel', recipient => {
    const packet = buildPacket(sample(), recipient, 'en');
    expect(packet.totals).toEqual(fixture.expected);
    expect(packet.draft).toContain('₹14,500');
    expect(packet.draft).toContain('₹10,000');
    expect(packet.draft).toContain('₹4,500');
    expect(packet.draft).toContain('000000000042');
    expect(packet.draft).toContain(sample().narrative[0]);
    expect(packet.missing).toContain('Payment 2 · Transaction reference');
    expect(packet.evidenceIndex).toContain('Synthetic alert 1');
    expect(packet.evidenceIndex).toContain('Synthetic alert 2');
    expect(packet.evidenceIndex).toContain('Synthetic alert 3');
    expect(packet.evidenceIndex).not.toContain('Synthetic alert 4');
    expect(packet.draft + packet.evidenceIndex).not.toMatch(/52,000|₹800|without my consent|not authori[sz]e|zero liability|working days/i);
  });

  it('keeps distinct equal amounts, preserves identifier labels and ignores the stale scalar total', () => {
    const s = sample();
    s.transactions[1].amountMinor = s.transactions[0].amountMinor;
    s.transactions[1].reference = { label: 'App ID', value: 'APP-001' };
    s.transactions[1].time = { text: '04/05/26', precision: 'unknown' };
    const packet = buildPacket(s, portal, 'en');
    expect(packet.totals.grossMinor).toBe(2_000_000);
    expect(packet.rows).toContainEqual(expect.objectContaining({ label: 'Payment 2 · App ID', value: 'APP-001' }));
    expect(packet.draft).toContain('04/05/26');
    expect(packet.draft).not.toContain('₹14,500');
    expect(packet.missing).toContain('Payment 2 · 12-digit transaction ID / UTR');
  });

  it('scopes sources, complaint reference and linked recoveries to the selected bank', () => {
    const s = sample();
    s.transactions[1].bank = 'ICICI';
    s.transactions[2] = { ...s.transactions[2], linkedDebitId: 'row-1', decision: 'recovered' };
    expect(filingBanks(s)).toEqual(['SBI', 'ICICI']);
    const first = buildPacket(s, { ...bank, reference: 'DEMO-42' }, 'en');
    expect(first.totals).toEqual({ grossMinor: 1_000_000, recoveredMinor: 80_000, outstandingMinor: 920_000 });
    expect(first.draft).toContain('DEMO-42');
    expect(first.draft + first.evidenceIndex).not.toMatch(/ICICI|4,500|Synthetic alert 3|both payments/);
    const second = buildPacket(s, { channel: 'bank', bank: 'ICICI' }, 'en');
    expect(second.totals.outstandingMinor).toBe(450_000);
    expect(second.draft + second.evidenceIndex).not.toMatch(/SBI|000000000042|Synthetic alert 4|DEMO-42/);
    expect(buildPacket(s, { channel: 'bank' }, 'en').ready).toBe(false);
  });

  it('prints a Hindi document and keeps the original confirmed facts, source date and digits', () => {
    const s = sample();
    s.narrative = ['कॉलर ने मुझसे भुगतान करवाया।'];
    s.transactions[1].time = { text: '१३/१२/२०२६', precision: 'date' };
    const packet = buildPacket(s, bank, 'hi');
    expect(packet.draft).toContain('कॉलर ने मुझसे भुगतान करवाया।');
    expect(packet.draft).toContain('१३/१२/२०२६');
    expect(packet.draft).toContain('000000000042');
    expect(packet.draft).toContain('₹14,500');
  });

  it('never promotes a failed, pending, non-INR or unlinked entry to a disputed payment', () => {
    const s = sample();
    const extra: Partial<Transaction>[] = [
      { status: 'failed' }, { decision: 'pending' }, { currency: 'USD' }, { amountMinor: null },
      { direction: 'credit', decision: 'recovered', linkedDebitId: 'absent' },
    ];
    s.transactions.push(...extra.map((overrides, i) => ({ ...s.transactions[0], id: 'other-' + i, bank: 'Other', ...overrides })));
    expect(buildPacket(s, portal, 'en').totals).toEqual(fixture.expected);
  });

  it('keeps raw evidence and incidental credentials out of documents, including in free text', () => {
    const s = sample();
    s.evidence[0].excerpt = 'My OTP was 864201. Balance INR 50,000.';
    s.evidence[0].label = 'SMS with OTP: ८६४२०१';
    s.narrative = ['I gave the caller my PIN १२३४.', 'The message showed password SampleOnly.', 'The caller asked me to make a payment.'];
    const p = buildPacket(s, bank, 'en');
    expect(p.draft + p.evidenceIndex).not.toMatch(/864201|८६४२०१|१२३४|50,000|SampleOnly/);
    expect(p.draft).toContain('The caller asked me to make a payment.');
  });

  it('does not turn a scalar legacy amount into an invented transaction or a recovery', () => {
    const s = { ...sample(), fields: fixture.oldCase.revisions[0].fields, transactions: [], evidence: [], narrative: [] } as MissionSnapshot;
    const packet = buildPacket(s, portal, 'en');
    expect(packet.draft).toContain('₹500');
    expect(packet.draft).not.toMatch(/Payment 1|000000000042|₹14,500/);
  });
});

describe('amendments for the recipient of a previous version', () => {
  it('withdraws the rent debit, names the remaining payment and anchors both versions and the complaint', () => {
    const prior = sample();
    const current = sample();
    current.rev = 2;
    current.transactions[1].decision = 'legitimate';
    expect(buildPacket(current, portal, 'en').draft).not.toContain('both payments');
    const a = buildAmendment(prior, current, { ...bank, reference: 'DEMO-42' });
    expect(a?.draft).toMatch(/withdraw.*₹4,500/i);
    expect(a?.draft).toContain('₹14,500');
    expect(a?.draft).toContain('₹10,000');
    expect(a?.draft).toContain('DEMO-42');
    expect(a?.draft).toContain('000000000042');
    expect(buildPacket(prior, bank, 'en').totals.grossMinor).toBe(1_450_000);
  });

  it('names both identifiers after a same-total correction, scoped to the affected bank', () => {
    const prior = sample();
    prior.transactions[1].bank = 'ICICI';
    const current = structuredClone(prior);
    current.rev++;
    current.transactions[0].reference!.value = '000000000043';
    const a = buildAmendment(prior, current, bank);
    expect(a?.draft).toContain('000000000042');
    expect(a?.draft).toContain('000000000043');
    expect(a?.draft).not.toContain('ICICI');
    expect(buildAmendment(prior, current, { channel: 'bank', bank: 'ICICI' })).toBeNull();
    expect(buildAmendment(prior, prior, bank)).toBeNull();
    expect(buildAmendment(prior, { ...current, caseId: 'other' }, bank)).toBeNull();
  });
});
