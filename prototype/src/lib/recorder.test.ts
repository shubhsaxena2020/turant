import { expect, it } from 'vitest';
import { MicLevel } from './micLevel';
import { CONVERSATION_PAUSE_MS, recorderTurnEnded } from './useListen';
import { splitRemoteAudio } from './whisper';

it('keeps a recorder turn open through a 2.1 second thinking pause', () => {
  expect(recorderTurnEnded(2100, 11_000, 1350)).toBe(false);
  expect(recorderTurnEnded(2500, 11_400, 1350)).toBe(true);
  expect(recorderTurnEnded(2500, 11_400, 3800)).toBe(false);
  expect(recorderTurnEnded(200, 52_000, 1350)).toBe(false);
  expect(recorderTurnEnded(200, 90_000, 1350)).toBe(true);
});

it('does not close a conversation turn on a 1.5 s breath between sentences (founder bug 13 Dec)', () => {
  expect(CONVERSATION_PAUSE_MS).toBeGreaterThanOrEqual(1800);
  const detector = new MicLevel(true);
  let ended = false;
  // "Hey, can you hear me properly?" [1.5 s pause] "Explain to me about yourself..."
  for (let ms = 0; ms < 8000; ms += 40) {
    const speaking = (ms >= 1000 && ms < 3000) || (ms >= 4500 && ms < 7500);
    detector.observe(speaking ? 0.004 : 0.001, ms);
    if (ms < 4500 && detector.quietFor >= CONVERSATION_PAUSE_MS) ended = true;
  }
  expect(ended).toBe(false);
});

it('lets quiet syllables sustain a recorder turn after speech is confirmed', () => {
  const detector = new MicLevel(true);
  for (let t = 0; t < 1000; t += 40) detector.observe(0.001, t);
  expect(detector.observe(0.003, 1000)).toBe(false);
  expect(detector.observe(0.003, 1040)).toBe(true);
  expect(detector.observe(0.0019, 1080)).toBe(true);
  expect(detector.observe(0.001, 1120)).toBe(false);
});

it.each([800, 1200])('keeps a softer second phrase after %i ms of silence and ends on final silence', pause => {
  const detector = new MicLevel(true);
  const resumedAt = 2000 + pause;
  const endOfSpeech = resumedAt + 1200;
  for (let ms = 0; ms <= endOfSpeech + CONVERSATION_PAUSE_MS + 200; ms += 40) {
    const first = ms >= 1000 && ms < 2000;
    const second = ms >= resumedAt && ms < endOfSpeech;
    detector.observe(first ? 0.004 : second ? 0.002 : 0.001, ms);
    if (detector.quietFor >= CONVERSATION_PAUSE_MS) {
      expect(ms - endOfSpeech).toBeGreaterThanOrEqual(CONVERSATION_PAUSE_MS - 80);
      expect(ms - endOfSpeech).toBeLessThanOrEqual(CONVERSATION_PAUSE_MS + 100);
      return;
    }
  }
  throw new Error('Turn did not end');
});

it('waits for the audio thread to distinguish a resumed syllable from a single click', () => {
  for (const sustained of [true, false]) {
    const detector = new MicLevel(true);
    for (let ms = 0; ms < 1000; ms += 40) detector.observe(.001, ms);
    detector.observe(.004, 1000);
    detector.observe(.004, 1040);
    for (let ms = 1080; ms < 2320; ms += 40) detector.observe(.001, ms);
    expect(detector.observe(.002, 2320)).toBe(false);
    expect(detector.quietFor).toBe(0);
    expect(detector.observe(sustained ? .002 : .001, 2360)).toBe(sustained);
    expect(detector.quietFor).toBe(sustained ? 0 : 1320);
  }
});

it('splits long remote input at a quiet boundary without losing any samples', () => {
  const pcm = new Float32Array(54 * 16_000).fill(0.1);
  pcm.fill(0, 22 * 16_000, 22.4 * 16_000);
  const chunks = splitRemoteAudio(pcm);
  expect(chunks.map(x => x.length).reduce((a, b) => a + b)).toBe(pcm.length);
  expect(chunks[0].length / 16_000).toBeGreaterThanOrEqual(22);
  expect(chunks[0].length / 16_000).toBeLessThanOrEqual(22.4);
  expect(chunks.every(x => x.length <= 25 * 16_000)).toBe(true);
  expect(chunks.every(x => x.buffer === pcm.buffer)).toBe(true);
});
