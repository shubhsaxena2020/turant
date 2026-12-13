import { afterEach, expect, it, vi } from 'vitest';
import { appInfo, dial, dismissShare, findBankSms, isAndroid, peekShare, readShare, shareText, smsEvidence } from './native';
import { parseEvidence, reconcileEvidence } from './evidence';
import { emptyLedger } from './mission';

afterEach(() => vi.unstubAllGlobals());
it('leaves ordinary browsers and unsupported bridge versions alone', async () => {
  for (const value of [undefined, {}, { TurantAndroid: { version: 2 } }]) {
    vi.stubGlobal('window', value);
    expect(isAndroid()).toBe(false);
    expect(await findBankSms()).toEqual({ status: 'unavailable' });
    expect(await Promise.all([dial('1930'), shareText('draft'), dismissShare('id')])).toEqual([false, false, false]);
    expect(await Promise.all([appInfo(), peekShare(), readShare('id')])).toEqual([null, null, null]);
  }
});
it('requests three days by default, preserves permission denial and routes explicit handoffs', async () => {
  const bridge = { version: 1, findBankSms: vi.fn().mockResolvedValue({ status: 'denied' }), dial: vi.fn().mockResolvedValue(true),
    shareText: vi.fn().mockResolvedValue(true), readShare: vi.fn().mockResolvedValue({ text: 'shared alert' }) };
  vi.stubGlobal('window', { TurantAndroid: bridge });
  expect(isAndroid()).toBe(true);
  expect((await findBankSms()).status).toBe('denied');
  expect(bridge.findBankSms).toHaveBeenCalledWith(3);
  expect(await dial('1930')).toBe(true);
  expect(bridge.dial).toHaveBeenCalledWith('1930');
  expect(await shareText('reviewed')).toBe(true);
  expect(await readShare('item')).toBe('shared alert');
  bridge.findBankSms.mockRejectedValueOnce(new Error());
  expect(await findBankSms()).toEqual({ status: 'unavailable' });
});

it.each([
  ['XX-HDFCBK', 'HDFC Bank', 'HDFC Bank A/c XX0123 debited Rs. 12,345.67 on 13-12-26 09:14 via UPI. UTR 000000000123', '13-12-26 09:14'],
  ['VM-SBIUPI', 'SBI', 'A/c X0123 debited by INR 12,345.67 on 13-Dec 09:14. UPI Ref No: 000000000123', '13-Dec 09:14'],
  ['VM-ICICIB', 'ICICI Bank', 'INR 12,345.67 spent on ICICI Bank Credit Card XX0123 on 13-Dec-26 09:14. RRN 000000000123', '13-Dec-26 09:14'],
  ['AD-AXISBK', 'Axis Bank', 'INR 12,345.67 withdrawn from Axis Bank A/c **0123 on 13/12/26 09:14. UTR 000000000123', '13/12/26 09:14'],
  ['AD-KOTAKB', 'Kotak Mahindra Bank', 'Kotak A/c XX0123 sent Rs 12,345.67 via UPI on 13-Dec 09:14. UPI Ref 000000000123', '13-Dec 09:14'],
  ['JD-PNBSMS', 'Punjab National Bank (PNB)', 'PNB A/c XX0123 debited ₹12,345.67 on 13-12-26 09:14. UTR 000000000123', '13-12-26 09:14'],
])('imports a selected %s message into the ordinary local ledger', (sender, bank, body, time) => {
  const receivedAt = Date.UTC(2026, 11, 13);
  const incoming = smsEvidence(body, { sender, receivedAt });
  const ledger = reconcileEvidence(emptyLedger(), incoming);
  expect(ledger.transactions[0]).toMatchObject({ amountMinor: 1234567, bank, direction: 'debit', decision: 'pending',
    time: { text: time }, reference: { value: '000000000123' } });
  expect(ledger.evidence[0]).toMatchObject({ kind: 'sms', capturedAt: new Date(receivedAt).toISOString(), label: 'Bank SMS' });
  expect(ledger.evidence[0].excerpt).toContain('•0123');
  expect(JSON.stringify(ledger)).not.toContain(body);
  expect(reconcileEvidence(ledger, parseEvidence(body)).transactions).toHaveLength(1);
});

it('keeps identical payment claims from different masked cards separate for review', () => {
  const body = 'Rs 500 spent on Axis card ending in 0123. RRN 000000000111';
  const ledger = reconcileEvidence(parseEvidence(body), parseEvidence(body.replace('0123', '5678')));
  expect(ledger.transactions).toHaveLength(2);
  expect(ledger.evidence.map(source => source.excerpt)).toEqual([
    expect.stringContaining('Card •0123'), expect.stringContaining('Card •5678'),
  ]);
});
