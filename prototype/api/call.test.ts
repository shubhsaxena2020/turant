// /api/call degrades like /api/chat: no keys or brain down -> 503 "offline", another site -> 403, and a working brain's
// event stream is passed through as it arrives.
import { afterEach, describe, expect, it, vi } from 'vitest';

async function load(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return import('./call');
}
const post = (origin?: string) =>
  new Request('https://turant.example/api/call', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }),
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('/api/call', () => {
  it('no keys: offline', async () => {
    const api = await load({ TURANT_BRAIN_URL: '', TURANT_BRAIN_SECRET: '' });
    expect((await api.POST(post('https://turant.example'))).status).toBe(503);
  });

  it("warm-up (GET): reads the brain's public /health without the secret, answers 204, at most 20 a minute", async () => {
    const urls: string[] = [];
    const heads: unknown[] = [];
    vi.stubGlobal('fetch', async (u: string, init?: RequestInit) => (urls.push(u), heads.push(init?.headers), new Response('{"ok":true}', { status: 200 })));
    const api = await load({ TURANT_BRAIN_URL: 'https://brain.example:8443', TURANT_BRAIN_SECRET: 'x'.repeat(32) });
    const get = () => new Request('https://turant.example/api/call', { headers: { 'x-forwarded-for': '1.2.3.4' } });
    expect((await api.GET(get())).status).toBe(204);
    expect(urls).toEqual(['https://brain.example:8443/health']);
    expect(heads[0]).toBeUndefined();
    for (let i = 0; i < 25; i++) await api.GET(get());
    expect(urls).toHaveLength(20);
  });

  it('another website is refused', async () => {
    const api = await load({ TURANT_BRAIN_URL: 'http://127.0.0.1:9', TURANT_BRAIN_SECRET: 'x'.repeat(32) });
    expect((await api.POST(post('https://evil.example'))).status).toBe(403);
  });

  it('brain unreachable: offline, quickly', async () => {
    const api = await load({ TURANT_BRAIN_URL: 'http://127.0.0.1:9', TURANT_BRAIN_SECRET: 'x'.repeat(32) });
    const r = await api.POST(post('https://turant.example'));
    expect(r.status).toBe(503);
  });

  it('streams the brain events through, with the secret only on the brain request', async () => {
    let sent: RequestInit | undefined;
    vi.stubGlobal('fetch', async (_u: string, init: RequestInit) => {
      sent = init;
      return new Response('{"t":"say","text":"Hello."}\n{"t":"done","reply":"Hello."}\n', { status: 200, headers: { 'content-type': 'application/x-ndjson' } });
    });
    const api = await load({ TURANT_BRAIN_URL: 'https://brain.example', TURANT_BRAIN_SECRET: 's'.repeat(32) });
    const r = await api.POST(post('https://turant.example'));
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('ndjson');
    const events = (await r.text()).split('\n').filter(Boolean).map((l) => JSON.parse(l));
    // a trace line first (when the function got the request and the brain's first bytes), then the brain's events unchanged
    expect(events.map((e) => e.t)).toEqual(['trace', 'say', 'done']);
    expect(events[0]).toMatchObject({ at: 'fn' });
    expect(events[0].first).toBeGreaterThanOrEqual(events[0].in);
    expect((sent?.headers as Record<string, string>)['x-turant-key']).toBe('s'.repeat(32));
  });

  it('passes the request id on to the brain', async () => {
    let sent: RequestInit | undefined;
    vi.stubGlobal('fetch', async (_u: string, init: RequestInit) => ((sent = init), new Response('{"t":"done","reply":""}\n', { status: 200 })));
    const api = await load({ TURANT_BRAIN_URL: 'https://brain.example', TURANT_BRAIN_SECRET: 's'.repeat(32) });
    const req = post('https://turant.example');
    req.headers.set('x-turant-rid', 'ab12cd34<script>');
    await (await api.POST(req)).text();
    expect((sent?.headers as Record<string, string>)['x-turant-rid']).toBe('ab12cd34script');
  });
});
