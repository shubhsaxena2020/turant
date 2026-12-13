import { afterEach, expect, it, vi } from 'vitest';
import { readSpeechLanguages, replyVoice, saveSpeechLanguages, speechLanguageCodes, suggestedLanguages } from './speechLanguages';

afterEach(() => vi.unstubAllGlobals());

it('suggests English and Hindi but sends no constraint until a choice is saved', () => {
  const data = new Map<string, string>([['turant.lang', 'bn-IN']]);
  vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key), setItem: (k: string, v: string) => data.set(k, v) });
  expect(suggestedLanguages).toEqual(['en-IN', 'hi-IN']);
  expect(speechLanguageCodes()).toBeUndefined();
  saveSpeechLanguages(['ta-IN', 'en-IN']);
  expect(readSpeechLanguages()).toEqual(['ta-IN', 'en-IN']);
  expect(speechLanguageCodes()).toBe('ta,en');
  expect(replyVoice('UPI பரிவர்த்தனை', 'ta-IN')).toBe('ta-IN');
  expect(replyVoice('Which bank?', 'ta-IN')).toBe('en-IN');
  saveSpeechLanguages(['hi-IN']);
  expect(replyVoice('SBI', 'hi-IN')).toBe('hi-IN');
  for (const value of ['null', '[]', '["es"]', '["hi-IN","hi-IN"]', '["en-IN","hi-IN","bn-IN"]', '{']) {
    data.set('turant.speechLanguages', value);
    expect(readSpeechLanguages()).toBeUndefined();
  }
});
