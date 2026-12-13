// /api/chat: the site's door to Turant's conversation brain (brain/server.mjs on the team laptop, behind a
// Tailscale Funnel). This function holds the shared secret, so the brain's address and key never reach the browser.
//   GET  -> { available }  (is the brain up right now? the app hides conversation mode if not)
//   POST -> { reply, sources }  body: { messages, lang, report }
// Env: TURANT_BRAIN_URL (https://…:8443), TURANT_BRAIN_SECRET.

const BRAIN = (process.env.TURANT_BRAIN_URL ?? '').replace(/\/$/, '');
const SECRET = process.env.TURANT_BRAIN_SECRET ?? '';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

// A first, per-instance limit; the brain keeps the real per-person and global limits.
const seen = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const mine = (seen.get(ip) ?? []).filter((t) => now - t < 60_000);
  mine.push(now);
  seen.set(ip, mine);
  if (seen.size > 2000) seen.clear();
  return mine.length > 12;
}

const clientIp = (req: Request) => (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';

/** Only this site's own pages may call it (another website's script is refused by the browser's Origin header). */
function sameSite(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

export async function GET(): Promise<Response> {
  if (!BRAIN || !SECRET) return json(200, { available: false });
  try {
    const r = await fetch(BRAIN + '/health', { signal: AbortSignal.timeout(4000) });
    const health = r.ok ? await r.json().catch(() => ({})) : {};
    return json(200, { available: r.ok, stt: health?.stt === true, ...(health?.sttGzip === true && { sttGzip: true }) });
  } catch {
    return json(200, { available: false });
  }
}

export async function POST(req: Request): Promise<Response> {
  if (!BRAIN || !SECRET) return json(503, { offline: true });
  if (!sameSite(req)) return json(403, { error: 'forbidden' });
  if (Number(req.headers.get('content-length') ?? 0) > 64_000) return json(413, { error: 'too large' });
  const ip = clientIp(req);
  if (tooMany(ip)) return json(429, { error: 'slow down' });
  const body = await req.text();
  if (body.length > 64_000) return json(413, { error: 'too large' });
  try {
    const r = await fetch(BRAIN + '/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-turant-key': SECRET, 'x-client-ip': ip },
      body,
      signal: AbortSignal.timeout(55_000),
    });
    const text = await r.text();
    if (r.status >= 500) return json(503, { offline: true });
    return new Response(text, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  } catch {
    return json(503, { offline: true });
  }
}
