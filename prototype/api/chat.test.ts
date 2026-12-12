// /api/chat must degrade cleanly: no keys -> "not available" (the app hides conversation mode); brain down -> 503
// "offline" (the app says so and keeps the report flow); another site -> 403. No request ever hangs.
import { afterEach, describe, expect, it, vi } from 'vitest';

async function load(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return import('./chat');
}
const post = (origin?: string) =>
  new Request('https://turant.example/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }),
  });

afterEach(() => vi.unstubAllEnvs());

describe('/api/chat without keys or brain', () => {
  it('no keys: not available, and a message gets "offline"', async () => {
    const api = await load({ TURANT_BRAIN_URL: '', TURANT_BRAIN_SECRET: '' });
    expect(await (await api.GET()).json()).toEqual({ available: false });
    const r = await api.POST(post('https://turant.example'));
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ offline: true });
  });

  it('brain unreachable: not available, "offline", quickly', async () => {
    const api = await load({ TURANT_BRAIN_URL: 'http://127.0.0.1:9', TURANT_BRAIN_SECRET: 'x'.repeat(32) });
    const t0 = Date.now();
    expect(await (await api.GET()).json()).toEqual({ available: false });
    const r = await api.POST(post('https://turant.example'));
    expect(r.status).toBe(503);
    expect(Date.now() - t0).toBeLessThan(10_000);
  });

  it('refuses another site, and a request with no origin', async () => {
    const api = await load({ TURANT_BRAIN_URL: 'http://127.0.0.1:9', TURANT_BRAIN_SECRET: 'x'.repeat(32) });
    expect((await api.POST(post('https://evil.example'))).status).toBe(403);
    expect((await api.POST(post())).status).toBe(403);
  });

  it('passes the repaired transcript through with the reply', async () => {
    const body = { reply: 'Okay.', heard: 'My Axis Bank account.' };
    vi.stubGlobal('fetch', async () => Response.json(body));
    try {
      const api = await load({ TURANT_BRAIN_URL: 'https://brain.example', TURANT_BRAIN_SECRET: 'test' });
      expect(await (await api.POST(post('https://turant.example'))).json()).toEqual(body);
    } finally { vi.unstubAllGlobals(); }
  });
});
