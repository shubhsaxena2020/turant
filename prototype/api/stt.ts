// /api/stt: recorded speech -> text on the Kaggle GPU (via the laptop brain, which knows the GPU server's address).
//   POST ?lang=en|hi&q=<the question the agent just asked>  body: audio (wav / webm) -> { text, ms } | 503
// Env: TURANT_BRAIN_URL, TURANT_BRAIN_SECRET (same as /api/chat).

const BRAIN = (process.env.TURANT_BRAIN_URL ?? '').replace(/\/$/, '');
const SECRET = process.env.TURANT_BRAIN_SECRET ?? '';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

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
  if (!BRAIN || !SECRET) return json(503, { error: 'unavailable' });
  if (!sameSite(req)) return json(403, { error: 'forbidden' });
  if (Number(req.headers.get('content-length') ?? 0) > 3_000_000) return json(413, { error: 'too large' });
  const audio = await req.arrayBuffer();
  if (audio.byteLength > 3_000_000) return json(413, { error: 'too large' });
  const q = new URL(req.url).searchParams;
  const qs = new URLSearchParams({ lang: (q.get('lang') ?? 'en').slice(0, 8), q: (q.get('q') ?? '').slice(0, 200) });
  if (q.has('langs')) qs.set('langs', q.get('langs')!);
  try {
    const r = await fetch(`${BRAIN}/stt?${qs}`, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream', 'x-turant-key': SECRET, 'x-client-ip': clientIp(req) },
      body: audio,
      signal: AbortSignal.timeout(12_000),
    });
    return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  } catch {
    return json(503, { error: 'unavailable' });
  }
}
