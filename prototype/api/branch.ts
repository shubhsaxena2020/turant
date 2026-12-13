// /api/branch: branch place -> verified IFSC, answered by the brain (brain/branch.mjs). Same secret and same-site rule as /api/chat.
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
  return mine.length > 10;
}

function sameSite(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).host === new URL(req.url).host; } catch { return false; }
}

export async function POST(req: Request): Promise<Response> {
  if (!BRAIN || !SECRET) return json(503, { offline: true });
  if (!sameSite(req)) return json(403, { error: 'forbidden' });
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) return json(429, { error: 'slow down' });
  const body = await req.text();
  if (body.length > 2000) return json(413, { error: 'too large' });
  try {
    const r = await fetch(BRAIN + '/branch', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-turant-key': SECRET, 'x-client-ip': ip },
      body,
      signal: AbortSignal.timeout(25_000),
    });
    const text = await r.text();
    if (r.status >= 500) return json(503, { offline: true });
    return new Response(text, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  } catch {
    return json(503, { offline: true });
  }
}
