import test from 'node:test';
import assert from 'node:assert/strict';

test('browser routes refuse tunnelled or proxied requests even with an allowed origin', async () => {
  const { browserAccess, browserOrigins } = await import('./origins.mjs');
  const origins = browserOrigins('');
  const res = { setHeader() {} };
  const base = { method: 'POST', headers: { origin: 'https://turant-app.vercel.app', host: '127.0.0.1:8791' } };
  assert.equal(browserAccess(base, res, origins, 'POST'), 200);
  for (const extra of [{ 'cf-ray': 'x' }, { 'cf-connecting-ip': '1.2.3.4' }, { 'x-forwarded-for': '1.2.3.4' }, { host: 'abc.trycloudflare.com' }]) {
    assert.equal(browserAccess({ ...base, headers: { ...base.headers, ...extra } }, res, origins, 'POST'), 403);
  }
});
