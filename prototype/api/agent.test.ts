import { afterEach, expect, it, vi } from 'vitest';
import { POST } from './agent';

const url = 'https://test.example/api/agent';
const request = (body: string, origin = 'https://test.example') => new Request(url,
  { method: 'POST', body, headers: { origin, 'content-type': 'application/json' } });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('requires exact origin and a bounded portal envelope before forwarding', async () => {
  vi.stubEnv('TURANT_BRAIN_URL', 'http://127.0.0.1:8811');
  vi.stubEnv('TURANT_BRAIN_SECRET', 'test-only');
  const upstream = vi.fn(); vi.stubGlobal('fetch', upstream);
  expect((await POST(request('{}', 'http://test.example'))).status).toBe(403);
  expect((await POST(request('{}', 'https://test.example.invalid'))).status).toBe(403);
  expect((await POST(request(' '.repeat(24001)))).status).toBe(413);
  expect((await POST(request('{"agent":"other"}'))).status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});
it('uses a fixed brain route, sends the proxy secret server-side and disables caching', async () => {
  vi.stubEnv('TURANT_BRAIN_URL', 'http://127.0.0.1:8811/');
  vi.stubEnv('TURANT_BRAIN_SECRET', 'test-only');
  const upstream = vi.fn().mockResolvedValue(new Response('{"phase":"phone"}'));
  vi.stubGlobal('fetch', upstream);
  const r = await POST(request('{"agent":"portal","action":"status"}'));
  expect(r.headers.get('cache-control')).toBe('no-store');
  expect(await r.json()).toEqual({ phase: 'phone' });
  expect(upstream).toHaveBeenCalledWith('http://127.0.0.1:8811/agent/portal', expect.objectContaining({
    headers: expect.objectContaining({ 'x-turant-key': 'test-only' }), body: '{"action":"status"}', redirect: 'error',
  }));
});

