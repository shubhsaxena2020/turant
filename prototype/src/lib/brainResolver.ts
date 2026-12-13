type Route = 'chat' | 'call';
type Backend = 'site' | 'local' | null;

/** Chromium uses the destination address space for HTTPS-to-loopback requests.
 * Older engines may reject that enum member even while accepting the loopback URL. */
export function brainFetch(url: string, init: RequestInit) {
  if (/^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?=[:/]|$)/i.test(url)) {
    const options: RequestInit & { targetAddressSpace: 'loopback' } = { ...init, credentials: 'omit', redirect: 'error', targetAddressSpace: 'loopback' };
    try { new Request(url, options); } catch { return fetch(url, init); }
    return fetch(url, options);
  }
  return fetch(url, init);
}

/** Both site routes use the same brain and advertise its availability at GET /api/chat. */
export function createBrainResolver(localUrl: string, request: (url: string, init: RequestInit) => Promise<Response> = brainFetch) {
  const local = localUrl.replace(/\/+$/, '') + '/v1';
  let cached: { backend: Backend; until: number } | undefined;
  /** The brain's big speech-to-text model (laptop GPU) is up: every device can use it instead of its own recogniser. */
  let stt = false;
  let sttGzip = false;
  let pending: Promise<Backend> | undefined;
  const listeners = new Set<() => void>();

  function remember(backend: Backend) {
    cached = { backend, until: Date.now() + (backend ? 60_000 : 10_000) };
    for (const notify of listeners) notify();
    return backend;
  }
  async function healthy(backend: 'site' | 'local') {
    const site = backend === 'site';
    try {
      const r = await request(site ? '/api/chat' : local + '/health', {
        // the site check crosses Vercel + the tunnel (1-1.5 s cold, more on mobile data); loopback answers at once
        signal: AbortSignal.timeout(site ? 6000 : 1500), cache: 'no-store', credentials: 'omit',
      });
      if (!r.ok) return false;
      const body = await r.json();
      if (body[site ? 'available' : 'ok'] !== true) return false;
      stt = body.stt === true;
      sttGzip = body.sttGzip === true;
      return true;
    } catch {
      return false;
    }
  }
  async function resolve(refresh = false): Promise<Backend> {
    if (pending) return pending;
    if (!refresh && cached && cached.until > Date.now()) return cached.backend;
    pending = (async () => remember(await healthy('site') ? 'site' : await healthy('local') ? 'local' : null))();
    try { return await pending; } finally { pending = undefined; }
  }
  async function run<T>(route: Route, send: (url: string) => Promise<T>): Promise<T> {
    const backend = await resolve();
    if (!backend) throw 'offline';
    try {
      return await send((backend === 'site' ? '/api' : local) + '/' + route);
    } catch (e) {
      if (e !== 'offline') throw e;
      const alternate = backend === 'site' ? 'local' : 'site';
      if (await healthy(alternate)) {
        remember(alternate);
        try { return await send((alternate === 'site' ? '/api' : local) + '/' + route); }
        catch (otherError) { if (otherError !== 'offline') throw otherError; }
      }
      remember(null);
      throw 'offline';
    }
  }
  return {
    resolve, run,
    sttReady: () => stt && !!cached?.backend,
    sttGzip: () => sttGzip && cached?.backend === 'site',
    online: () => cached ? cached.backend !== null : undefined,
    subscribe: (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify); }; },
  };
}

export const brainResolver = createBrainResolver(import.meta.env.VITE_LOCAL_BRAIN_URL || 'http://127.0.0.1:8791');
