import { describe, expect, it } from 'vitest';
import { asksSomething } from './useListen';

describe('asksSomething (voice call: does a short pause end the turn?)', () => {
  it('a question or a request ends it', () => {
    for (const s of [
      'Hello Turant, I just opened this. What can you actually help me with',
      'Is this a scam?',
      'Should I tell them the OTP',
      'Please give me the SBI number',
      'Tell me the cyber fraud helpline number.',
      'Link kholne ke baad paise kat gaye, ab main kya karoon',
      'HDFC ka number batao',
      'अब मैं क्या करूँ',
    ])
      expect(asksSomething(s), s).toBe(true);
  });

  it('a statement waits for more', () => {
    for (const s of [
      'Hello Turant, I just opened this.',
      'Someone from my bank called me just now',
      'I lost eight thousand rupees in a fake job scam an hour ago.',
      'Mujhe bijli bill ke naam se ek SMS aaya tha',
      'I want a careful answer with sources.',
      '',
    ])
      expect(asksSomething(s), s).toBe(false);
  });
});
