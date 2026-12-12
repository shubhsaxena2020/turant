import { describe, expect, it } from 'vitest';
import { extractFields } from './extract';

const now = new Date('2026-12-13T10:00:00');
const v = (t: string, lang: 'en-IN' | 'hi-IN' = 'en-IN') =>
  Object.fromEntries(Object.entries(extractFields(t, { lang, now })).map(([k, x]) => [k, x?.value]));

describe('spoken self-corrections: the value after the correction word wins', () => {
  it.each([
    ['I lost five thousand no sorry four thousand five hundred rupees', 'amount', 4500],
    ['5000 rupees, actually 4500', 'amount', 4500],
    ['it was 3000 I mean 3500 rupees', 'amount', 3500],
    ['not 5000, it was 4500', 'amount', 4500],
    ['paanch hajaar nahi saade chaar hajaar gaye', 'amount', 4500],
    ['do lakh nahi dhai lakh', 'amount', 250000],
    ['HDFC no wait ICICI bank', 'bank', 'ICICI Bank'],
    ['SBI sorry Axis bank', 'bank', 'Axis Bank'],
    ['google pay i mean phone pe', 'paymentApp', 'PhonePe'],
  ])('%s', (text, field, value) => {
    expect(v(text)[field]).toBe(value);
  });

  it('leaves ordinary negation alone', () => {
    expect(v('SBI se 5000 gaye, refund nahi mila', 'hi-IN')).toMatchObject({ bank: 'State Bank of India (SBI)', amount: 5000 });
    expect(v('I did not share my OTP but they took 5000 rupees from HDFC')).toMatchObject({ amount: 5000, bank: 'HDFC Bank' });
    expect(v('yesterday at 7 actually 8 pm').amount).toBeUndefined();
  });

  it('keeps an explicit amount on a noisy Hinglish KYC transcript', () => {
    expect(v('SBI, accounts 5,000 rupees, KYC update, call came.', 'hi-IN')).toMatchObject({ amount: 5000 });
  });
});
