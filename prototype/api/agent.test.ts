import { afterEach, expect, it, vi } from 'vitest';
import { POST } from './agent';

const site = 'https://turant.example';
const request = (body: string, origin = site) => new Request(site + '/api/agent', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it('blocks other origins, sub-actions and oversized bodies before forwarding', async () => {
  const send = vi.fn(); vi.stubGlobal('fetch', send);
  expect((await POST(request('{}', 'https://other.example'))).status).toBe(403);
  expect((await POST(request('{"action":"send"}'))).status).toBe(400);
  expect((await POST(request('ए'.repeat(1000)))).status).toBe(413);
  expect(send).not.toHaveBeenCalled();
});
it('streams the agent reply through the secret-checked route', async () => {
  vi.stubEnv('TURANT_BRAIN_URL', 'http://127.0.0.1:8812');
  vi.stubEnv('TURANT_BRAIN_SECRET', 'synthetic-test-only');
  const lines = '{"step":"mentions"}\n{"step":"done"}\n';
  const send = vi.fn(async () => new Response(lines)); vi.stubGlobal('fetch', send);
  const reply = await POST(request('{"action":"trail","confirmPublicLookup":true,"domain":"example.com"}'));
  expect(send).toHaveBeenCalledWith('http://127.0.0.1:8812/agent', expect.objectContaining({
    redirect: 'error', headers: expect.objectContaining({ 'x-turant-key': 'synthetic-test-only' }),
  }));
  expect(reply.headers.get('content-type')).toBe('application/x-ndjson');
  expect(await reply.text()).toBe(lines);
});
