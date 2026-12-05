import { describe, expect, it, vi } from 'vitest';
import type { CallEvent } from './call';

vi.mock('./speech', () => {
  const spoken: string[] = [];
  return {
    speech: {
      spoken,
      speak: vi.fn(async (t: string) => {
        spoken.push(t);
        await new Promise((ok) => setTimeout(ok, 5));
      }),
      cancelSpeech: vi.fn(),
    },
  };
});
vi.mock('./voice', () => ({ neuralVoice: { prefetch: vi.fn() } }));

const { parseEvent, fillerFor, SentenceVoice, streamCall } = await import('./call');
const { speech } = (await import('./speech')) as unknown as { speech: { spoken: string[] } };

describe('parseEvent', () => {
  it('accepts known events and caps their sizes', () => {
    expect(parseEvent('{"t":"say","text":"Hello."}')).toEqual({ t: 'say', text: 'Hello.' });
    expect(parseEvent('{"t":"tool","name":"web_search","said":true}')).toEqual({ t: 'tool', name: 'web_search', said: true });
    const d = parseEvent(JSON.stringify({ t: 'done', reply: 'x', sources: [{ title: 't', url: 'https://a.in' }, 5], notes: ['n', 3], action: 'prepare', guarded: false }));
    expect(d).toEqual({ t: 'done', reply: 'x', tools: [], sources: [{ title: 't', url: 'https://a.in' }], notes: ['n'], action: 'prepare', guarded: false });
    expect((parseEvent(JSON.stringify({ t: 'say', text: 'a'.repeat(5000) })) as { text: string }).text.length).toBe(600);
  });
  it('drops junk', () => {
    expect(parseEvent('not json')).toBeNull();
    expect(parseEvent('{"t":"hack"}')).toBeNull();
    expect(parseEvent('{"t":"say","text":""}')).toBeNull();
    expect((parseEvent('{"t":"done","action":"wire_money"}') as { action?: string }).action).toBeUndefined();
  });
});

describe('fillerFor', () => {
  it('per tool and language', () => {
    expect(fillerFor('deep_research', 'en-IN')).toMatch(/properly/);
    expect(fillerFor('web_search', 'hi-IN')).toMatch(/Ek second/);
    expect(fillerFor('bank_helpline', 'ta-IN')).toMatch(/official website/);
  });
});

describe('SentenceVoice', () => {
  it('speaks sentences in order as they arrive, reports start and idle', async () => {
    speech.spoken.length = 0;
    const v = new SentenceVoice('en-IN');
    let started = 0;
    v.onStart = () => started++;
    v.add('One.');
    v.add('Two.');
    await new Promise((ok) => setTimeout(ok, 2));
    v.add('Three.');
    await v.idle();
    expect(speech.spoken).toEqual(['One.', 'Two.', 'Three.']);
    expect(started).toBe(1);
    expect(v.speaking).toBe(false);
  });
  it('stop drops the queue at once', async () => {
    speech.spoken.length = 0;
    const v = new SentenceVoice('en-IN');
    v.add('First sentence.');
    v.add('Second sentence.');
    v.stop();
    await v.idle();
    await new Promise((ok) => setTimeout(ok, 20));
    expect(speech.spoken).toEqual(['First sentence.']);
  });
});

describe('streamCall', () => {
  it('sends once more when the first request never answers', async () => {
    let n = 0;
    vi.stubGlobal('fetch', (_u: string, init: RequestInit) => {
      n++;
      if (n === 1) return new Promise((_ok, no) => init.signal?.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError'))));
      return Promise.resolve(new Response('{"t":"say","text":"Hello there."}\n{"t":"done","reply":"Hello there."}\n', { status: 200 }));
    });
    const ev: string[] = [];
    await streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, (e) => ev.push(e.t), undefined, 50);
    expect(n).toBe(2);
    expect(ev).toEqual(['say', 'done']);
    vi.unstubAllGlobals();
  });
  it('sends again quickly when there are no response headers, long before the first-event deadline', async () => {
    let n = 0;
    vi.stubGlobal('fetch', (_u: string, init: RequestInit) => {
      n++;
      if (n === 1) return new Promise((_ok, no) => init.signal?.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError'))));
      return Promise.resolve(new Response('{"t":"say","text":"Hi."}\n{"t":"done","reply":"Hi."}\n', { status: 200 }));
    });
    const t0 = Date.now();
    const ev: string[] = [];
    await streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, (e) => ev.push(e.t), undefined, 10_000, 50);
    expect(n).toBe(2);
    expect(ev).toEqual(['say', 'done']);
    expect(Date.now() - t0).toBeLessThan(2000);
    vi.unstubAllGlobals();
  });
  it('a slow model after quick headers is not cut by the headers deadline', async () => {
    let n = 0;
    vi.stubGlobal('fetch', async () => {
      n++;
      const body = new ReadableStream<Uint8Array>({
        async start(c) {
          await new Promise((ok) => setTimeout(ok, 150));
          c.enqueue(new TextEncoder().encode('{"t":"say","text":"Hi."}\n{"t":"done","reply":"Hi."}\n'));
          c.close();
        },
      });
      return new Response(body, { status: 200 });
    });
    const ev: string[] = [];
    await streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, (e) => ev.push(e.t), undefined, 10_000, 50);
    expect(n).toBe(1);
    expect(ev).toEqual(['say', 'done']);
    vi.unstubAllGlobals();
  });
  it('a retry carries the same turn id as the first attempt; a new turn gets a new one', async () => {
    const turns: string[] = [];
    let n = 0;
    vi.stubGlobal('fetch', (_u: string, init: RequestInit) => {
      turns.push(JSON.parse(String(init.body)).turn);
      if (++n === 1) return new Promise((_ok, no) => init.signal?.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError'))));
      return Promise.resolve(new Response('{"t":"say","text":"Hi."}\n{"t":"done","reply":"Hi."}\n', { status: 200 }));
    });
    await streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, () => undefined, undefined, 10_000, 50);
    await streamCall([{ role: 'user', content: 'again' }], 'en-IN', {}, () => undefined, undefined, 10_000, 50);
    expect(turns).toHaveLength(3);
    expect(turns[0]).toMatch(/^[a-z0-9]{6,}$/);
    expect(turns[1]).toBe(turns[0]);
    expect(turns[2]).not.toBe(turns[0]);
    vi.unstubAllGlobals();
  });
  it('a stream that goes silent after Turant started answering ends the turn with what was said', async () => {
    vi.stubGlobal('fetch', async () => {
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(new TextEncoder().encode('{"t":"say","text":"Call 1930 now."}\n{"t":"say","text":"Then block your card."}\n'));
          // ...and nothing more: the end of the stream never arrives
        },
      });
      return new Response(body, { status: 200 });
    });
    const ev: CallEvent[] = [];
    const t0 = Date.now();
    await streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, (e) => ev.push(e), undefined, 10_000, 5_000, 60);
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(ev.map((e) => e.t)).toEqual(['say', 'say', 'done']);
    expect(ev[2]).toMatchObject({ t: 'done', reply: 'Call 1930 now. Then block your card.', notes: [] });
    vi.unstubAllGlobals();
  });
  it('heartbeats keep a slow turn alive past the silence limit', async () => {
    vi.stubGlobal('fetch', async () => {
      const enc = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        async start(c) {
          c.enqueue(enc.encode('{"t":"say","text":"Let me look that up."}\n{"t":"tool","name":"deep_research","said":true}\n'));
          for (let i = 0; i < 4; i++) {
            await new Promise((ok) => setTimeout(ok, 40));
            c.enqueue(enc.encode('{"t":"ping"}\n'));
          }
          c.enqueue(enc.encode('{"t":"say","text":"Here is what I found."}\n{"t":"done","reply":"Let me look that up. Here is what I found.","notes":["x"]}\n'));
          c.close();
        },
      });
      return new Response(body, { status: 200 });
    });
    const ev: CallEvent[] = [];
    await streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, (e) => ev.push(e), undefined, 10_000, 5_000, 70);
    expect(ev.map((e) => e.t)).toEqual(['say', 'tool', 'say', 'done']);
    expect(ev[3]).toMatchObject({ notes: ['x'] });
    vi.unstubAllGlobals();
  });
  it('a stream that closes before any answer is still an error', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"t":"ping"}\n', { status: 200 }));
    await expect(streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, () => undefined, undefined, 10_000, 5_000, 60)).rejects.toBe('offline');
    vi.unstubAllGlobals();
  });
  it('a quick failure before any answer (the function could not reach the brain) is tried once more', async () => {
    let n = 0;
    vi.stubGlobal('fetch', async () => (++n === 1 ? new Response('{"offline":true}', { status: 503 }) : new Response('{"t":"say","text":"Hi."}\n{"t":"done","reply":"Hi."}\n', { status: 200 })));
    const ev: string[] = [];
    await streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, (e) => ev.push(e.t));
    expect(n).toBe(2);
    expect(ev).toEqual(['say', 'done']);
    vi.unstubAllGlobals();
  });
  it('two failures in a row give up (offline)', async () => {
    let n = 0;
    vi.stubGlobal('fetch', async () => (n++, new Response('{"offline":true}', { status: 503 })));
    await expect(streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, () => undefined)).rejects.toBe('offline');
    expect(n).toBe(2);
    vi.unstubAllGlobals();
  });
  it('a busy brain is not retried', async () => {
    let n = 0;
    vi.stubGlobal('fetch', async () => (n++, new Response('{}', { status: 429 })));
    await expect(streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, () => undefined, undefined, 50)).rejects.toBe('busy');
    expect(n).toBe(1);
    vi.unstubAllGlobals();
  });
});
