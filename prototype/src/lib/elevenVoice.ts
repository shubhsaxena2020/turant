// Turant's permanent ElevenLabs voice, via /api/tts (POST). Resolves null on any failure so the caller falls back to the
// Edge voice and then the device voice. After a failure the route is skipped for a minute, so replies are never held up.
import { brainFetch, brainResolver } from './brainResolver';

const FIRST_BYTE_MS = 3500;
const PAUSE_MS = 60_000;
let pausedUntil = 0;

export function resetElevenVoice() { pausedUntil = 0; }

type Target = { url: string; send: typeof fetch };
/** The same brain the replies come from: through the site, or the laptop's own brain when the site cannot reach it. */
async function brainTarget(): Promise<Target | null> {
  // Never wait on a health check here: the site route is tried by default and answers fast when the brain is down,
  // so the voice falls back on its own. Only a laptop already known to talk to its own brain goes local.
  const backend = await Promise.race([brainResolver.resolve(), new Promise<null>(done => setTimeout(() => done(null), 300))]);
  if (backend === 'local') return { url: (import.meta.env.VITE_LOCAL_BRAIN_URL || 'http://127.0.0.1:8791').replace(/\/+$/, '') + '/v1/tts', send: brainFetch as typeof fetch };
  return { url: '/api/tts', send: (url, init) => fetch(url, init) };
}

export async function fetchEleven(text: string, signal: AbortSignal, target: () => Promise<Target | null> = brainTarget): Promise<Response | null> {
  if (Date.now() < pausedUntil) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  const own = new AbortController();
  const timer = setTimeout(() => own.abort(), FIRST_BYTE_MS);
  const relay = () => own.abort();
  signal.addEventListener('abort', relay);
  try {
    const to = await target();
    if (!to) return null;
    const r = await to.send(to.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: own.signal,
    });
    if (r.ok && r.headers.get('content-type')?.startsWith('audio/')) return r;
    pausedUntil = Date.now() + PAUSE_MS;
    return null;
  } catch {
    if (!signal.aborted) pausedUntil = Date.now() + PAUSE_MS;
    return null;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', relay);
  }
}
