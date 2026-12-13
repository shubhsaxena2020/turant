import { afterEach, expect, it, vi } from 'vitest';
import { fetchEleven, resetElevenVoice } from './elevenVoice';

const audio = () => new Response(new Uint8Array(900), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
const tgt = (f: unknown) => async () => ({ url: '/api/tts', send: f as typeof fetch });
afterEach(() => { resetElevenVoice(); vi.useRealTimers(); });

it('posts the text to /api/tts and returns the audio response', async () => {
  const f = vi.fn(async () => audio());
  const r = await fetchEleven('Hello', new AbortController().signal, tgt(f));
  expect(r?.ok).toBe(true);
  expect(f).toHaveBeenCalledWith('/api/tts', expect.objectContaining({ method: 'POST', body: JSON.stringify({ text: 'Hello' }) }));
});

it.each([['429', () => new Response('{}', { status: 429 })], ['non-audio 200', () => new Response('{}', { status: 200, headers: { 'content-type': 'text/html' } })], ['offline throw', () => { throw new TypeError('offline'); }]])(
  'falls back (null) on %s, then skips the route for a minute so replies are not delayed', async (_n, make) => {
    const f = vi.fn(async () => make());
    expect(await fetchEleven('Hello', new AbortController().signal, tgt(f))).toBeNull();
    expect(await fetchEleven('Again', new AbortController().signal, tgt(f))).toBeNull();
    expect(f).toHaveBeenCalledTimes(1);
  });

it('gives up after 3.5 s without a first byte', async () => {
  vi.useFakeTimers();
  const f = vi.fn((_u: string, init: RequestInit) => new Promise<Response>((_ok, no) => { const stop = () => no(new DOMException('x', 'AbortError')); if (init.signal!.aborted) stop(); else init.signal!.addEventListener('abort', stop); }));
  const p = fetchEleven('Hello', new AbortController().signal, tgt(f));
  await vi.advanceTimersByTimeAsync(3600);
  expect(await p).toBeNull();
});

it('a caller abort is not counted as a route failure', async () => {
  const c = new AbortController();
  const f = vi.fn((_u: string, init: RequestInit) => new Promise<Response>((_ok, no) => { const stop = () => no(new DOMException('x', 'AbortError')); if (init.signal!.aborted) stop(); else init.signal!.addEventListener('abort', stop); }));
  const p = fetchEleven('Hello', c.signal, tgt(f));
  c.abort();
  expect(await p).toBeNull();
  const g = vi.fn(async () => audio());
  expect((await fetchEleven('Next', new AbortController().signal, tgt(g)))?.ok).toBe(true);
});
