type Route = 'chat' | 'call';
type Backend = 'site' | 'local' | null;

/** Both site routes use the same brain and advertise its availability at GET /api/chat. */
export function createBrainResolver(localUrl: string, request: typeof fetch = (...args) => fetch(...args)) {
  const local = localUrl.replace(/\/+$/, '') + '/v1';
  let cached: { backend: Backend; until: number } | undefined;
  let pending: Promise<Backend> | undefined;
  const listeners = new Set<() => void>();

  function remember(backend: Backend) {
    cached = { backend, until: Date.now() + (backend ? 60_000 : 10_000) };
    for (const notify of listeners) notify();
    return backend;
  }
  async function healthy(backend: 'site' | 'local') {
    try {
      const site = backend === 'site';
      const r = await request(site ? '/api/chat' : local + '/health', {
        signal: AbortSignal.timeout(1500), cache: 'no-store', credentials: 'omit',
      });
      return r.ok && (await r.json())[site ? 'available' : 'ok'] === true;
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
      if (backend === 'site' && await healthy('local')) {
        remember('local');
        try { return await send(local + '/' + route); }
        catch (localError) { if (localError !== 'offline') throw localError; }
      }
      remember(null);
      throw 'offline';
    }
  }
  return {
    resolve, run,
    online: () => cached ? cached.backend !== null : undefined,
    subscribe: (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify); }; },
  };
}

export const brainResolver = createBrainResolver(import.meta.env.VITE_LOCAL_BRAIN_URL || 'http://127.0.0.1:8791');
