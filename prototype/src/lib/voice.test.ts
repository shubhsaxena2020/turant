import { describe, expect, it } from 'vitest';
import { voiceChunks } from './voice';

describe('voiceChunks', () => {
  it('sends the first sentence alone, then packs the rest', () => {
    expect(voiceChunks('Call 1930 right now, the cyber fraud helpline. Then call your bank. Ask them to block your card.')).toEqual([
      'Call 1930 right now, the cyber fraud helpline.',
      'Then call your bank. Ask them to block your card.',
    ]);
  });
  it('keeps a very short opener with the next sentence', () => {
    expect(voiceChunks("I'm sorry. Please call 1930 now. Then call your bank.")).toEqual(["I'm sorry. Please call 1930 now.", 'Then call your bank.']);
  });
  it('splits Hindi on the danda and never exceeds the request size', () => {
    expect(voiceChunks('घबराइए मत। अभी 1930 पर कॉल कीजिए।')).toEqual(['घबराइए मत। अभी 1930 पर कॉल कीजिए।']);
    expect(voiceChunks('x'.repeat(900)).every((c) => c.length <= 380)).toBe(true);
  });
});
