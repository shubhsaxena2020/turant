// The phone supplies a per-run capability. Only this proxy knows the brain key.
const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const error = (status: number, message: string) => new Response(JSON.stringify({ error: message }), { status, headers });

export async function POST(req: Request) {
  if (req.headers.get('origin') !== new URL(req.url).origin) return error(403, 'Forbidden.');
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return error(415, 'Use JSON.');
  const brain = process.env.TURANT_BRAIN_URL?.replace(/\/$/, '');
  const secret = process.env.TURANT_BRAIN_SECRET;
  if (!brain || !secret) return error(503, 'The laptop brain is offline.');
  const limit = 24000;
  if (Number(req.headers.get('content-length')) > limit) return error(413, 'Request too large.');
  try {
    const reader = req.body?.getReader();
    if (!reader) return error(400, 'Missing request.');
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > limit) { await reader.cancel(); return error(413, 'Request too large.'); }
      chunks.push(value);
    }
    const body = Buffer.concat(chunks);
    const input = JSON.parse(body.toString('utf8'));
    if (input?.agent !== 'portal') return error(400, 'Unknown agent.');
    delete input.agent;
    const upstream = await fetch(brain + '/agent/portal', { method: 'POST', redirect: 'error',
      headers: { 'content-type': 'application/json', 'x-turant-key': secret,
        'x-client-ip': (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim().slice(0,64) },
      body: JSON.stringify(input), signal: AbortSignal.timeout(8000) });
    if (upstream.status >= 500) return error(503, 'The laptop brain is unavailable.');
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (e) { return e instanceof SyntaxError ? error(400, 'Invalid JSON.') : error(503, 'The laptop brain is unavailable.'); }
}

