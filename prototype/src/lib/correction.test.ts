import { describe, expect, it } from 'vitest';
import { parseCorrection } from './extract';

describe('typed corrections', () => {
  it.each([
    ['Amount do lakh nahi, dhai lakh rupaye tha', 'amount', 250000],
    ['amount do lakh nahi, dhai lakh tha', 'amount', 250000],
    ['Amount was 2,50,000.', 'amount', 250000],
    ['Bank was HDFC, not SBI.', 'bank', 'HDFC Bank'],
  ])('parses %s as the replacement value', (input, field, value) => {
    expect(parseCorrection(input, { lang: 'hi-IN' })).toMatchObject({ field, value });
  });

  it('returns no correction for text without a replacement value', () => {
    expect(parseCorrection('amount galat hai', { lang: 'hi-IN' })).toBeNull();
  });
});
