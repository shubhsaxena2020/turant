import { describe, expect, it, vi } from 'vitest';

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
  it('a busy brain is not retried', async () => {
    let n = 0;
    vi.stubGlobal('fetch', async () => (n++, new Response('{}', { status: 429 })));
    await expect(streamCall([{ role: 'user', content: 'hi' }], 'en-IN', {}, () => undefined, undefined, 50)).rejects.toBe('busy');
    expect(n).toBe(1);
    vi.unstubAllGlobals();
  });
});
