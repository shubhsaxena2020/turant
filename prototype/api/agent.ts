// Single same-site proxy for brain agent sub-actions. The browser never receives the shared key.
const fail = (status: number) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

export async function POST(req: Request) {
  if (req.headers.get('origin') !== new URL(req.url).origin) return fail(403);
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return fail(415);
  if (Number(req.headers.get('content-length')) > 2048) return fail(413);
  const reader = req.body?.getReader();
  if (!reader) return fail(400);
  const buffer = new Uint8Array(2048);
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > buffer.length) { await reader.cancel(); return fail(413); }
    buffer.set(value, size);
    size += value.length;
  }
  const body = new TextDecoder().decode(buffer.subarray(0, size));
  try { if (JSON.parse(body)?.action !== 'trail') return fail(400); } catch { return fail(400); }
  const target = process.env.TURANT_BRAIN_URL?.replace(/\/$/, '');
  const secret = process.env.TURANT_BRAIN_SECRET;
  if (!target || !secret) return fail(503);
  try {
    const response = await fetch(target + '/agent', { method: 'POST', redirect: 'error', body,
      headers: { 'content-type': 'application/json', 'x-turant-key': secret,
        'x-client-ip': (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim().slice(0, 64) },
      signal: AbortSignal.timeout(30000) });
    if (!response.ok || !response.body) return fail(response.status >= 500 || response.ok ? 503 : response.status);
    return new Response(response.body, { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store, no-transform',
      'x-content-type-options': 'nosniff', 'x-accel-buffering': 'no' } });
  } catch { return fail(503); }
}
