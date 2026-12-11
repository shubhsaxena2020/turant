import { PassThrough } from 'node:stream';
import { afterEach, expect, it, vi } from 'vitest';
import { synthesize } from '../server/edgeSpeech';

const sockets = vi.hoisted(() => [] as { close: ReturnType<typeof vi.fn>; audio: PassThrough }[]);
vi.mock('msedge-tts', () => ({
  OUTPUT_FORMAT: { AUDIO_24KHZ_48KBITRATE_MONO_MP3: 'mp3' },
  MsEdgeTTS: class {
    close = vi.fn();
    audio = new PassThrough();
    constructor() { sockets.push(this); }
    async setMetadata() {}
    toStream() {
      this.audio = new PassThrough();
      this.audio.write(Buffer.alloc(720, 1));
      return { audioStream: this.audio };
    }
  },
}));

afterEach(() => { vi.useRealTimers(); sockets.length = 0; });

it('streams the first packet, leases distinct sockets and reuses all three after completion', async () => {
  vi.useFakeTimers();
  const open = () => Promise.all(['one', 'two', 'three'].map(t => synthesize(t, 'test-voice')));
  const drain = async (streams: ReadableStream<Uint8Array>[]) => {
    const readers = streams.map(s => s.getReader());
    for (const r of readers) expect((await r.read()).value?.length).toBe(720);
    sockets.forEach((s, i) => s.audio.end(Buffer.alloc(720, i + 2)));
    for (const r of readers) {
      expect((await r.read()).done).toBe(false);
      expect((await r.read()).done).toBe(true);
    }
  };
  await drain(await open());
  await drain(await open());
  expect(sockets).toHaveLength(3);
  vi.advanceTimersByTime(30_001);
  for (const s of sockets) expect(s.close).toHaveBeenCalledOnce();
});

it('discards a cancelled socket so its tail cannot reach the next request', async () => {
  const stream = await synthesize('first', 'cancel-test');
  await stream.cancel();
  expect(sockets[0].close).toHaveBeenCalledOnce();
  const second = await synthesize('second', 'cancel-test');
  expect(sockets).toHaveLength(2);
  await second.cancel();
});
