import { describe, expect, it } from 'vitest';
import { voiceChunks } from './voice';
import { stockAudioPath } from './voiceChoice';
import catalog from './voiceCatalog.json';

it('plays the recorded advice in the selected voice, including Hindi heard in the English UI', () => {
  expect(stockAudioPath('en-IN', 'en-IN-PrabhatNeural', catalog['hi-IN'].payment)).toBe('/voices/hi-IN-MadhurNeural/payment.mp3');
  expect(stockAudioPath('en-IN', 'en-IN-NeerjaNeural', catalog['en-IN'].code)).toBe('/voices/en-IN-NeerjaNeural/code.mp3');
  expect(stockAudioPath('hi-IN', 'hi-IN-SwaraNeural', 'एक नया जवाब।')).toBeUndefined();
});

describe('voiceChunks', () => {
  it('keeps sentence boundaries for scheduling', () => {
    expect(voiceChunks('Call 1930 right now, the cyber fraud helpline. Then call your bank. Ask them to block your card.')).toEqual([
      'Call 1930 right now, the cyber fraud helpline.',
      'Then call your bank.', 'Ask them to block your card.',
    ]);
  });
  it('starts on a short opener', () => {
    expect(voiceChunks("I'm sorry. Please call 1930 now. Then call your bank.")).toEqual(["I'm sorry.", "Please call 1930 now.", 'Then call your bank.']);
  });
  it('splits Hindi on the danda and never exceeds the request size', () => {
    expect(voiceChunks('घबराइए मत। अभी 1930 पर कॉल कीजिए।')).toEqual(['घबराइए मत।', 'अभी 1930 पर कॉल कीजिए।']);
    expect(voiceChunks('x'.repeat(900)).every((c) => c.length <= 380)).toBe(true);
  });
});
