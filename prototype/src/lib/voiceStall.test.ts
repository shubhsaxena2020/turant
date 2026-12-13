import { afterEach, expect, it, vi } from 'vitest';
import { neuralVoice, PlaybackQueue } from './voice';

afterEach(() => {
  neuralVoice.stop();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function waitingForAudio(installed = true) {
  vi.useFakeTimers();
  vi.spyOn(neuralVoice, 'usable').mockReturnValue(true);
  vi.spyOn(neuralVoice, 'unlock').mockResolvedValue(true);
  let deliver!: (clip: Awaited<ReturnType<typeof neuralVoice.load>>) => void;
  vi.spyOn(neuralVoice, 'load').mockReturnValue(new Promise(resolve => { deliver = resolve; }));
  let deviceStarts!: () => void;
  let deviceEnds!: () => void;
  const fallback = vi.fn((_text: string, _lang: string, started?: () => void) => {
    deviceStarts = () => started?.();
    return new Promise<void>(resolve => { deviceEnds = resolve; });
  });
  const stopDevice = vi.fn(() => deviceEnds());
  const queue = new PlaybackQueue('en-IN', fallback, stopDevice, () => installed);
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

it('keeps waiting for neural audio when the language has no local voice', async () => {
  const run = waitingForAudio(false);
  await vi.advanceTimersByTimeAsync(1800);
  expect(run.fallback).not.toHaveBeenCalled();
  run.deliver(null);
  await vi.advanceTimersByTimeAsync(0);
  expect(run.fallback).toHaveBeenCalledTimes(1);
  run.end();
  await run.queue.idle();
});

it('a device error before start leaves the pending MP3 eligible and releases a failed load', async () => {
  const run = waitingForAudio();
  await vi.advanceTimersByTimeAsync(1800);
  run.end();
  await vi.advanceTimersByTimeAsync(0);
  expect(run.queue.speaking).toBe(true);
  run.deliver(null);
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
  vi.spyOn(neuralVoice, 'context').mockReturnValue({ state: 'running', currentTime: 1, createBufferSource: () => source, createGain: () => gain } as unknown as AudioContext);
  await vi.advanceTimersByTimeAsync(1800);
  run.deliver({ buffer: {} as AudioBuffer, from: 0, length: 1 });
  await vi.advanceTimersByTimeAsync(0);
  expect(run.stopDevice).toHaveBeenCalledTimes(1);
  expect(source.start).toHaveBeenCalledTimes(1);
  source.onended();
  await run.queue.idle();
});

it('an unavailable output context goes straight to device speech', async () => {
  vi.spyOn(neuralVoice, 'usable').mockReturnValue(true);
  vi.spyOn(neuralVoice, 'unlock').mockResolvedValue(false);
  const load = vi.spyOn(neuralVoice, 'load');
  const fallback = vi.fn().mockResolvedValue(undefined);
  const queue = new PlaybackQueue('en-IN', fallback, vi.fn());
  queue.add('Keep the alert.');
  await queue.idle();
  expect(load).not.toHaveBeenCalled();
  expect(fallback).toHaveBeenCalledOnce();
});

it('uses device speech if the context suspends during synthesis and cannot resume', async () => {
  vi.spyOn(neuralVoice, 'usable').mockReturnValue(true);
  const unlock = vi.spyOn(neuralVoice, 'unlock').mockResolvedValueOnce(true).mockResolvedValue(false);
  vi.spyOn(neuralVoice, 'load').mockResolvedValue({ buffer: {} as AudioBuffer, from: 0, length: 1 });
  const source = vi.fn();
  vi.spyOn(neuralVoice, 'context').mockReturnValue({ state: 'suspended', createBufferSource: source } as unknown as AudioContext);
  const fallback = vi.fn().mockResolvedValue(undefined);
  const queue = new PlaybackQueue('hi-IN', fallback, vi.fn());
  queue.add('संदेश देखें।');
  await queue.idle();
  expect(unlock).toHaveBeenCalledTimes(2);
  expect(source).not.toHaveBeenCalled();
  expect(fallback).toHaveBeenCalledOnce();
});

it('expires an unresponsive decoder and allows a fresh load of the same sentence', async () => {
  vi.useFakeTimers();
  vi.spyOn(neuralVoice, 'usable').mockReturnValue(true);
  const decode = vi.fn().mockImplementationOnce(() => new Promise(() => {})).mockRejectedValueOnce(new Error('bad audio'));
  vi.spyOn(neuralVoice, 'context').mockReturnValue({ decodeAudioData: decode } as unknown as AudioContext);
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([1]), { headers: { 'content-type': 'audio/mpeg' } })));
  const first = neuralVoice.load('Check the payment.', 'en-IN');
  await vi.advanceTimersByTimeAsync(9600);
  expect(await first).toBeNull();
  expect(await neuralVoice.load('Check the payment.', 'en-IN')).toBeNull();
  expect(decode).toHaveBeenCalledTimes(2);
});
