// /api/call: the voice call's door to Turant's brain (POST /call on the team laptop, behind a Tailscale Funnel).
// Same checks as /api/chat; the reply is streamed through unchanged (one JSON event per line), so the app can start
// speaking the first sentence while the model is still writing the rest. The secret never reaches the browser.
// Env: TURANT_BRAIN_URL (https://…:8443), TURANT_BRAIN_SECRET.

import { Agent, setGlobalDispatcher } from 'undici';

const BRAIN = (process.env.TURANT_BRAIN_URL ?? '').replace(/\/$/, '');
const SECRET = process.env.TURANT_BRAIN_SECRET ?? '';

// A new connection to the brain through Funnel costs about 1 s before the first byte (measured 5 Dec: 1.2-1.9 s to
// headers on a new one, 0.3-0.4 s on a reused one). Keep idle connections for a minute (Node's fetch default is 4 s),
// so a turn can reuse the one the warm-up (GET below) or the previous turn opened, while this instance lives.
setGlobalDispatcher(new Agent({ keepAliveTimeout: 60_000, keepAliveMaxTimeout: 120_000 }));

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

const warmed = new Map<string, number[]>();
/**
 * GET /api/call: warm-up, sent when a call starts and when each turn starts listening. Opens (or keeps) the
 * connection to the brain by reading its public /health, so the turn itself does not pay for a new connection.
 * Always 204 and nothing else; at most 20 a minute per address.
 */
export async function GET(req: Request): Promise<Response> {
  const done = new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
  if (!BRAIN) return done;
  const ip = clientIp(req);
  const now = Date.now();
  const mine = (warmed.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (mine.length >= 20) return done;
  warmed.set(ip, [...mine, now]);
  if (warmed.size > 2000) warmed.clear();
  try {
    const r = await fetch(BRAIN + '/health', { signal: AbortSignal.timeout(5000) });
    await r.arrayBuffer();
    console.log('warm', Date.now() - now, r.status);
  } catch (e) {
    console.log('warm failed', Date.now() - now, String((e as Error)?.cause ?? e).slice(0, 80));
  }
  return done;
}

export async function POST(req: Request): Promise<Response> {
  if (!BRAIN || !SECRET) return json(503, { offline: true });
  if (!sameSite(req)) return json(403, { error: 'forbidden' });
  if (Number(req.headers.get('content-length') ?? 0) > 64_000) return json(413, { error: 'too large' });
  const ip = clientIp(req);
  if (tooMany(ip)) return json(429, { error: 'slow down' });
  const tIn = Date.now();
  const rid = (req.headers.get('x-turant-rid') ?? '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
  const body = await req.text();
  if (body.length > 64_000) return json(413, { error: 'too large' });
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
      return json(503, { offline: true });
    }
    if (!r.ok) return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    console.log('call', rid || '-', 'fetch', tFetch - tIn, 'headers', tHeaders - tFetch);
    return new Response(withTrace(r.body, { t: 'trace', at: 'fn', rid, in: tIn, fetch: tFetch, headers: tHeaders }), { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-content-type-options': 'nosniff', 'x-accel-buffering': 'no' } });
  } catch (e) {
    console.log('call', rid || '-', 'brain unreachable', Date.now() - tIn, String((e as Error)?.cause ?? e).slice(0, 120));
    return json(503, { offline: true });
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
