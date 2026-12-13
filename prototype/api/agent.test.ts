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

it('blocks other origins, sub-actions and oversized bodies before forwarding', async () => {
  const send = vi.fn(); vi.stubGlobal('fetch', send);
  expect((await POST(post({}, { origin: 'https://other.example' }))).status).toBe(403);
  expect((await POST(post({ action: 'send' }))).status).toBe(400);
  expect((await POST(post({ action: 'trail', text: '\u20b9'.repeat(1000) }))).status).toBe(413);
  expect(send).not.toHaveBeenCalled();
});
it('streams the agent reply through the secret-checked route', async () => {
  vi.stubEnv('TURANT_BRAIN_URL', 'http://127.0.0.1:8812');
  vi.stubEnv('TURANT_BRAIN_SECRET', key);
  const lines = '{"step":"mentions"}\n{"step":"done"}\n';
  const send = vi.fn(async () => new Response(lines)); vi.stubGlobal('fetch', send);
  const reply = await POST(post({"action":"trail","confirmPublicLookup":true,"domain":"example.com"}));
  expect(send).toHaveBeenCalledWith('http://127.0.0.1:8812/agent', expect.objectContaining({
    redirect: 'error', headers: expect.objectContaining({ 'x-turant-key': key }),
  }));
  expect(reply.headers.get('content-type')).toBe('application/x-ndjson');
  expect(await reply.text()).toBe(lines);
});

it('bounds portal requests and rejects an unknown agent even for a communications action', async () => {
  const upstream = vi.fn(); vi.stubGlobal('fetch', upstream);
  expect((await POST(post({ agent: 'portal', action: 'status' }, { origin: 'http://turant.example' }))).status).toBe(403);
  expect((await POST(post({ agent: 'portal', action: 'status', text: ' '.repeat(24000) }))).status).toBe(413);
  expect((await POST(post({ agent: 'other', action: 'status' }))).status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});
it('sends portal status only to the authenticated agent route without a communications session', async () => {
  const upstream = vi.fn().mockResolvedValue(new Response('{"phase":"phone"}')); vi.stubGlobal('fetch', upstream);
  const body = { agent: 'portal', action: 'status' };
  const r = await POST(post(body, { cookie: session }));
  expect(r.headers.get('cache-control')).toContain('no-store');
  expect(r.headers.get('content-type')).toBe('application/json');
  expect(r.headers.has('set-cookie')).toBe(false);
  expect(await r.json()).toEqual({ phase: 'phone' });
  expect(upstream).toHaveBeenCalledWith('https://brain.invalid/agent', expect.objectContaining({
    headers: { 'content-type': 'application/json', 'x-turant-key': key, 'x-client-ip': '' },
    body: JSON.stringify(body), redirect: 'error',
  }));
});

it.each(['prepare', 'confirm', 'stream', 'oauth_start', 'disconnect', 'outbox_letter', 'simulate_reply', 'stop'])(
  'forwards communications %s with the bound browser session', async action => {
    const contentType = action === 'stream' ? 'application/x-ndjson' : 'application/json';
    const upstream = vi.fn().mockResolvedValue(new Response('{}\n', { headers: { 'content-type': contentType } }));
    vi.stubGlobal('fetch', upstream);
    const response = await POST(post({ action }, { cookie: session }));
    expect(upstream).toHaveBeenCalledWith('https://brain.invalid/agent', expect.objectContaining({
      headers: expect.objectContaining({ 'x-comms-session': 'a'.repeat(36) }), body: JSON.stringify({ action }),
    }));
    expect(response.headers.get('content-type')).toBe(contentType);
    if (action === 'stream') expect(response.headers.get('x-accel-buffering')).toBe('no');
    expect(await response.text()).toBe('{}\n');
  });

it.each(['start', 'accept', 'requestOtp', 'otp', 'captcha', 'resume', 'stop'])(
  'forwards portal %s with its capability envelope', async action => {
    const body = { agent: 'portal', action, token: 'a'.repeat(64) };
    const upstream = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal('fetch', upstream);
    const response = await POST(post(body));
    expect(upstream).toHaveBeenCalledWith('https://brain.invalid/agent', expect.objectContaining({
      body: JSON.stringify(body), redirect: 'error',
    }));
    expect(response.headers.has('set-cookie')).toBe(false);
  });
