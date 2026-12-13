import { describe, expect, it } from 'vitest';
import { asksSomething, earlyReadingEnds, heardOutcome, STATEMENT_PAUSE_MS } from './useListen';
import { extractFields } from './extract';

it('keeps a dialled 1930 out of the incident time and preserves an actual clock time', () => {
  for (const digits of ['19.30', '19:30', '1930']) {
    const heard = heardOutcome('I already called ' + digits + '.', 0.9);
    expect(heard.text).toBe('I already called 1930.');
    expect(extractFields(heard.text).time).toBeUndefined();
  }
  const twoTimes = 'The debit was at 19:30. I called at 19.30 yesterday.';
  expect(heardOutcome(twoTimes, 0).text).toBe(twoTimes);
  expect(heardOutcome('Scheduled call 19:30.', 0).text).toBe('Scheduled call 19:30.');
});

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

describe('earlyReadingEnds (voice call, in-page Whisper: does the early reading end the turn?)', () => {
  it('a question ends the turn as soon as the reading is back', () => {
    expect(earlyReadingEnds('What should I do now?', 1300, 300)).toBe(true);
  });
  it('a statement waits for the full statement pause, so a softly started second sentence is not cut off', () => {
    const s = 'Half an hour ago I sent two thousand rupees to a fake courier number.';
    expect(earlyReadingEnds(s, 1300, 300)).toBe(false);
    expect(earlyReadingEnds(s, STATEMENT_PAUSE_MS + 50, 300)).toBe(true);
  });
  it('never before the reading has been back 250 ms, except after a very long silence', () => {
    expect(earlyReadingEnds('What now?', 3000, 0)).toBe(false);
    expect(earlyReadingEnds('What now?', 3000, 200)).toBe(false);
    expect(earlyReadingEnds('', 10001, 0)).toBe(true);
  });
});
