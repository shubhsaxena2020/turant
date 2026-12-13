import { afterEach, describe, expect, it, vi } from 'vitest';
import { brainFetch, createBrainResolver } from './brainResolver';

const local = 'http://127.0.0.1:8791';
const ok = (body: unknown) => Response.json(body);
afterEach(() => vi.restoreAllMocks());

describe('brain routes', () => {
  it('prefers the site for chat and call and shares its cached health check', async () => {
    const fetch = vi.fn(async () => ok({ available: true }));
    const resolver = createBrainResolver(local, fetch);
    const send = vi.fn(async url => url);
    expect(await Promise.all([resolver.resolve(), resolver.resolve()])).toEqual(['site', 'site']);
    expect(await resolver.run('chat', send)).toBe('/api/chat');
    expect(await resolver.run('call', send)).toBe('/api/call');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each(['unavailable', 'error', 'static app'])('probes local after %s at the site', async failure => {
    const request = vi.fn(async (url: RequestInfo | URL) => {
      if (url !== '/api/chat') return ok({ ok: true });
      if (failure === 'error') throw new TypeError('network');
      return failure === 'static app' ? new Response('<html>') : ok({ available: false });
    });
    const resolver = createBrainResolver(local + '/', request);
    expect(await resolver.run('chat', async url => url)).toBe(local + '/v1/chat');
    expect(await resolver.run('call', async url => url)).toBe(local + '/v1/call');
    expect(request.mock.calls.map(c => c[0])).toEqual(['/api/chat', local + '/v1/health']);
  });

  it('compresses STT only with explicit support on the selected site route', async () => {
    let health = { available: true, stt: true, sttGzip: false };
    const resolver = createBrainResolver(local, async url => ok(url === '/api/chat' ? health : { ok: true, stt: true, sttGzip: true }));
    await resolver.resolve();
    expect(resolver.sttGzip()).toBe(false);
    health = { ...health, sttGzip: true };
    await resolver.resolve(true);
    expect(resolver.sttGzip()).toBe(true);
    health = { ...health, available: false };
    expect(await resolver.resolve(true)).toBe('local');
    expect(resolver.sttGzip()).toBe(false);
  });

  it('sends nothing offline and retries health on an explicit call-start refresh', async () => {
    let up = false;
    const resolver = createBrainResolver(local, async url => ok(url === '/api/chat' ? { available: false } : { ok: up }));
    const send = vi.fn();
    await expect(resolver.run('call', send)).rejects.toBe('offline');
    expect(send).not.toHaveBeenCalled();
    up = true;
    expect(await resolver.resolve()).toBeNull();
    expect(await resolver.resolve(true)).toBe('local');
  });

  it('fails over an unavailable site POST and reports offline only after local also fails', async () => {
    const resolver = createBrainResolver(local, async url => ok(url === '/api/chat' ? { available: true } : { ok: true }));
    const send = vi.fn().mockRejectedValueOnce('offline').mockResolvedValueOnce('answer');
    await expect(resolver.run('chat', send)).resolves.toBe('answer');
    expect(send.mock.calls.map(c => c[0])).toEqual(['/api/chat', local + '/v1/chat']);
    expect(resolver.online()).toBe(true);
    await expect(resolver.run('chat', async () => { throw 'offline'; })).rejects.toBe('offline');
    expect(resolver.online()).toBe(false);
  });

  it('returns to a recovered site if a cached local backend goes down', async () => {
    let siteUp = false;
    const resolver = createBrainResolver(local, async url => ok(url === '/api/chat' ? { available: siteUp } : { ok: true }));
    expect(await resolver.resolve()).toBe('local');
    siteUp = true;
    const send = vi.fn().mockRejectedValueOnce('offline').mockResolvedValueOnce('back');
    expect(await resolver.run('call', send)).toBe('back');
    expect(send.mock.calls.map(c => c[0])).toEqual([local + '/v1/call', '/api/call']);
  });

  it('marks only loopback fetches with the browser destination address space', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok({ ok: true }));
    await brainFetch(local + '/v1/health', {});
    await brainFetch('/api/chat', {});
    expect(fetch.mock.calls[0][1]).toMatchObject({ targetAddressSpace: 'loopback', credentials: 'omit' });
    expect(fetch.mock.calls[1][1]).not.toHaveProperty('targetAddressSpace');
  });

  it.each(['busy', 'bad', 'cancelled'])('does not resend a %s turn to another backend', async error => {
    const request = vi.fn(async () => ok({ available: true }));
    const resolver = createBrainResolver(local, request);
    await expect(resolver.run('call', async () => { throw error; })).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
    expect(resolver.online()).toBe(true);
  });

  it('expires both positive and negative health results', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
    let up = false;
    const resolver = createBrainResolver(local, async () => ok({ available: up }));
    expect(await resolver.resolve()).toBeNull();
    clock.mockReturnValue(11_000);
    up = true;
    expect(await resolver.resolve()).toBe('site');
    up = false;
    expect(await resolver.resolve()).toBe('site');
    clock.mockReturnValue(72_000);
    // stale-while-revalidate: the last working brain is used while the re-check runs
    expect(await resolver.resolve()).toBe('site');
    // both re-checks failed, so the brain is now given up
    expect(await resolver.resolve(true)).toBeNull();
  });

  it('keeps a working brain through one failed check', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
    let calls = 0;
    const resolver = createBrainResolver(local, async (url) => url === '/api/chat' ? ok({ available: ++calls !== 2 }) : ok({ ok: false }));
    expect(await resolver.resolve()).toBe('site');
    clock.mockReturnValue(61_000);
    expect(await resolver.resolve(true)).toBe('site');
  });
});
