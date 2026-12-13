import { afterEach, expect, it, vi } from 'vitest';
import { neuralVoice, PlaybackQueue } from './voice';

afterEach(() => {
  neuralVoice.stop();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function waitingForAudio() {
  vi.useFakeTimers();
  vi.spyOn(neuralVoice, 'usable').mockReturnValue(true);
  vi.spyOn(neuralVoice, 'unlock').mockResolvedValue(true);
  let deliver!: (clip: Awaited<ReturnType<typeof neuralVoice.load>>) => void;
  vi.spyOn(neuralVoice, 'load').mockReturnValue(new Promise(resolve => { deliver = resolve; }));
  let deviceStarts!: () => void;
  let deviceEnds!: () => void;
  const fallback = vi.fn((_text: string, started?: () => void) => {
    deviceStarts = () => started?.();
    return new Promise<void>(resolve => { deviceEnds = resolve; });
  });
  const stopDevice = vi.fn(() => deviceEnds());
  const queue = new PlaybackQueue('en-IN', fallback, stopDevice, () => true);
  queue.add('Keep the payment alert.');
  return { queue, fallback, stopDevice, deliver, start: () => deviceStarts(), end: () => deviceEnds() };
}

it('a stalled front sentence is spoken once by the installed voice and releases the queue', async () => {
  const run = waitingForAudio();
  await vi.advanceTimersByTimeAsync(1800);
  expect(run.fallback).toHaveBeenCalledTimes(1);
  run.start();
  run.deliver(null);
  run.end();
  await run.queue.idle();
  expect(run.fallback).toHaveBeenCalledTimes(1);
});

it('barge-in cancels a pending native start and ignores the late fetch', async () => {
  const run = waitingForAudio();
  await vi.advanceTimersByTimeAsync(1800);
  run.queue.stop();
  expect(run.stopDevice).toHaveBeenCalledTimes(1);
  run.start();
  run.deliver(null);
  await vi.advanceTimersByTimeAsync(0);
  expect(run.queue.speaking).toBe(false);
  expect(run.fallback).toHaveBeenCalledTimes(1);
});

it('a late playable MP3 wins if device speech was requested but has not started', async () => {
  const run = waitingForAudio();
  vi.stubGlobal('window', { dispatchEvent: vi.fn() });
  const source = { playbackRate: {}, connect: () => gain, start: vi.fn(), stop: vi.fn(), disconnect: vi.fn(), onended: () => {} };
  const gain = { connect: vi.fn(), disconnect: vi.fn(), gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() } };
  vi.spyOn(neuralVoice, 'context').mockReturnValue({ currentTime: 1, createBufferSource: () => source, createGain: () => gain } as unknown as AudioContext);
  await vi.advanceTimersByTimeAsync(1800);
  run.deliver({ buffer: {} as AudioBuffer, from: 0, length: 1 });
  await vi.advanceTimersByTimeAsync(0);
  expect(run.stopDevice).toHaveBeenCalledTimes(1);
  expect(source.start).toHaveBeenCalledTimes(1);
  source.onended();
  await run.queue.idle();
});
