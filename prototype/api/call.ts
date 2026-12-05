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

/** Experiment (exp/alt-origin): the app's retry may come from another host of this same deployment (its unique URL or
 *  its branch URL, from Vercel's system env). Returns that origin so the response can carry CORS headers; '' otherwise. */
function partnerOrigin(req: Request): string {
  const origin = req.headers.get('origin');
  if (!origin) return '';
  try {
    const host = new URL(origin).host;
    const own = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter(Boolean);
    return host !== new URL(req.url).host && own.includes(host) ? origin : '';
  } catch {
    return '';
  }
}

export async function POST(req: Request): Promise<Response> {
  if (!BRAIN || !SECRET) return json(503, { offline: true });
  const partner = partnerOrigin(req);
  if (!sameSite(req) && !partner) return json(403, { error: 'forbidden' });
  const cors: Record<string, string> = partner ? { 'access-control-allow-origin': partner, vary: 'origin' } : {};
  /** Error replies to a partner-origin retry carry the CORS header too, so the app can read 429 as "busy". */
  const reply = (status: number, b: unknown) => {
    const r = json(status, b);
    for (const [k, v] of Object.entries(cors)) r.headers.set(k, v);
    return r;
  };
  if (Number(req.headers.get('content-length') ?? 0) > 64_000) return reply(413, { error: 'too large' });
  const ip = clientIp(req);
  if (tooMany(ip)) return reply(429, { error: 'slow down' });
  const tIn = Date.now();
  const rid = (req.headers.get('x-turant-rid') ?? new URL(req.url).searchParams.get('rid') ?? '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
  const body = await req.text();
  if (body.length > 64_000) return reply(413, { error: 'too large' });
  try {
    const tFetch = Date.now();
    const r = await fetch(BRAIN + '/call', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-turant-key': SECRET, 'x-client-ip': ip, ...(rid ? { 'x-turant-rid': rid } : {}) },
      body,
      signal: AbortSignal.timeout(75_000),
    });
    const tHeaders = Date.now();
    if (r.status >= 500 || !r.body) {
      console.log('call', rid || '-', 'brain status', r.status);
      return reply(503, { offline: true });
    }
    if (!r.ok) return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors } });
    console.log('call', rid || '-', partner ? 'via partner' : '', 'fetch', tFetch - tIn, 'headers', tHeaders - tFetch);
    return new Response(withTrace(r.body, { t: 'trace', at: 'fn', rid, in: tIn, fetch: tFetch, headers: tHeaders }), { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-content-type-options': 'nosniff', 'x-accel-buffering': 'no', ...cors } });
  } catch (e) {
    console.log('call', rid || '-', 'brain unreachable', Date.now() - tIn, String((e as Error)?.cause ?? e).slice(0, 120));
    return reply(503, { offline: true });
  }
}

/** The brain's stream, unchanged, after one trace line saying when the function got the request, the upstream headers and
 *  the first upstream bytes (epoch ms). The app ignores trace lines; harness/stall_probe.mjs reads them. */
function withTrace(body: ReadableStream<Uint8Array>, trace: Record<string, unknown>): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  let first = true;
  let bytes = 0;
  const since = () => Date.now() - Number(trace.in);
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, ctl) {
        if (first) {
          first = false;
          ctl.enqueue(enc.encode(JSON.stringify({ ...trace, first: Date.now() }) + '\n'));
        }
        bytes += chunk.length;
        ctl.enqueue(chunk);
      },
      // how the stream ended, for the logs: the brain closed it (end), or the browser went away (cancel)
      flush() {
        console.log('call', trace.rid || '-', 'end', since(), 'bytes', bytes);
      },
      cancel(reason: unknown) {
        console.log('call', trace.rid || '-', 'cancel', since(), 'bytes', bytes, String(reason).slice(0, 60));
      },
    } as Transformer<Uint8Array, Uint8Array>),
  );
}
