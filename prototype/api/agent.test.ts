import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GET, POST } from './agent';

const origin = 'https://turant.example', key = 'fixture'.repeat(5);
const session = '__Host-turant_comms=' + 'a'.repeat(36);
function post(body: unknown, extra: Record<string,string> = {}) {
  return new Request(origin + '/api/agent', { method: 'POST', headers: { origin, 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) });
}
beforeEach(() => { vi.stubEnv('TURANT_BRAIN_URL', 'https://brain.invalid'); vi.stubEnv('TURANT_BRAIN_SECRET', key); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it('blocks cross-site, unbound confirmations, oversized UTF-8 input and browser-initiated OAuth exchanges', async () => {
  const upstream = vi.fn(); vi.stubGlobal('fetch', upstream);
  expect((await POST(post({ action: 'status' }, { origin: 'https://evil.invalid' }))).status).toBe(403);
  expect((await POST(post({ action: 'confirm' }))).status).toBe(401);
  expect((await POST(post({ action: 'prepare', text: '₹'.repeat(23000) }))).status).toBe(413);
  expect((await POST(post({ action: 'oauth_finish' }, { cookie: session }))).status).toBe(400);
  expect((await GET(new Request(origin + '/api/agent?state=x&code=y'))).status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});
it('opens a private host-only session and forwards the brain secret only upstream', async () => {
  const upstream = vi.fn(async () => Response.json({ demo: true })); vi.stubGlobal('fetch', upstream);
  const r = await POST(post({ action: 'status', caseId: 'fixture' }));
  expect(await r.json()).toEqual({ demo: true });
  expect(r.headers.get('set-cookie')).toMatch(/__Host-turant_comms=.*HttpOnly; SameSite=Lax; Secure$/);
  expect(r.headers.get('cache-control')).toContain('no-store');
  expect(upstream).toHaveBeenCalledWith('https://brain.invalid/agent', expect.objectContaining({ headers: expect.objectContaining({ 'x-turant-key': key }) }));
});
it('OAuth callback returns to the originating case without placing the code or token in the redirect', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ caseId: 'case_42' }));
  const r = await GET(new Request(origin + '/api/agent?state=opaque&code=private', { headers: { cookie: session } }));
  expect(r.status).toBe(303);
  expect(r.headers.get('location')).toBe('/report?mission=case_42');
  expect(r.headers.get('referrer-policy')).toBe('no-referrer');
});
