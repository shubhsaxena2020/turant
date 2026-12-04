// /api/call: the voice call's door to Turant's brain (POST /call on the team laptop, behind a Tailscale Funnel).
// Same checks as /api/chat; the reply is streamed through unchanged (one JSON event per line), so the app can start
// speaking the first sentence while the model is still writing the rest. The secret never reaches the browser.
// Env: TURANT_BRAIN_URL (https://…:8443), TURANT_BRAIN_SECRET.

const BRAIN = (process.env.TURANT_BRAIN_URL ?? '').replace(/\/$/, '');
const SECRET = process.env.TURANT_BRAIN_SECRET ?? '';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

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

function sameSite(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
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
    const r = await fetch(BRAIN + '/call', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-turant-key': SECRET, 'x-client-ip': ip },
      body,
      signal: AbortSignal.timeout(75_000),
    });
    if (r.status >= 500 || !r.body) return json(503, { offline: true });
    if (!r.ok) return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    return new Response(r.body, { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-content-type-options': 'nosniff', 'x-accel-buffering': 'no' } });
  } catch {
    return json(503, { offline: true });
  }
}
