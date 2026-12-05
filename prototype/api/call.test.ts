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

  it('another website is refused', async () => {
    const api = await load({ TURANT_BRAIN_URL: 'http://127.0.0.1:9', TURANT_BRAIN_SECRET: 'x'.repeat(32) });
    expect((await api.POST(post('https://evil.example'))).status).toBe(403);
  });

  it("alt-origin retry: only this deployment's own other host is accepted, with a CORS header", async () => {
    vi.stubGlobal('fetch', async () => new Response('{"t":"done","reply":""}\n', { status: 200 }));
    const env ={ TURANT_BRAIN_URL: 'https://brain.example', TURANT_BRAIN_SECRET: 's'.repeat(32), VERCEL_URL: 'proto-abc.vercel.app', VERCEL_BRANCH_URL: 'proto-git-x.vercel.app' };
    const api = await load(env);
    const ok = await api.POST(post('https://proto-git-x.vercel.app'));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('access-control-allow-origin')).toBe('https://proto-git-x.vercel.app');
    const same = await api.POST(post('https://turant.example'));
    expect(same.status).toBe(200);
    expect(same.headers.get('access-control-allow-origin')).toBeNull();
    expect((await api.POST(post('https://someone-else.vercel.app'))).status).toBe(403);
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
