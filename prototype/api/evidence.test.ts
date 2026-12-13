import { afterEach, expect, it, vi } from 'vitest';
import { POST } from './evidence';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const make = (origin: string, type = 'image/png', length = 8) => new Request('https://example.test/api/evidence', {
  method: 'POST', headers: { origin, 'content-type': type, 'content-length': String(length) }, body: new Uint8Array(8),
});
it('rejects an off-site upload, unsupported type and excess bytes without forwarding', async () => {
  const forward = vi.fn(); vi.stubGlobal('fetch', forward);
  expect((await POST(make('https://other.test'))).status).toBe(403);
  expect((await POST(make('https://example.test', 'application/pdf'))).status).toBe(415);
  expect((await POST(make('https://example.test', 'image/png', 1500001))).status).toBe(413);
  expect(forward).not.toHaveBeenCalled();
});
it('uses a dedicated authenticated upstream and prevents caching of results', async () => {
  vi.stubEnv('TURANT_BRAIN_URL', 'http://localhost:8801'); vi.stubEnv('TURANT_BRAIN_SECRET', 'test');
  const forward = vi.fn(async () => Response.json({ amount: null, utr: null })); vi.stubGlobal('fetch', forward);
  const result = await POST(make('https://example.test'));
  expect(forward).toHaveBeenCalledWith('http://localhost:8801/evidence', expect.objectContaining({
    method: 'POST', headers: expect.objectContaining({ 'x-turant-key': 'test', 'content-type': 'image/png' }),
  }));
  expect(result.headers.get('cache-control')).toBe('no-store');
  expect(await result.json()).toEqual({ amount: null, utr: null });
});
