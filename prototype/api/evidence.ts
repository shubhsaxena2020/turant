// Binary receipts use a dedicated same-origin proxy and the authenticated
// backend route. The browser never receives the router or brain credentials.
const limit = 1_500_000;
const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const error = (status: number) => new Response(JSON.stringify({ error: 'Receipt unavailable. Paste the alert or enter a payment.' }), { status, headers });

export async function POST(req: Request): Promise<Response> {
  if (req.headers.get('origin') !== new URL(req.url).origin) return error(403);
  const mime = req.headers.get('content-type') ?? '';
  if (!['image/png', 'image/jpeg'].includes(mime)) return error(415);
  if (Number(req.headers.get('content-length')) > limit) return error(413);
  const backend = process.env.TURANT_BRAIN_URL?.replace(/\/$/, '');
  const key = process.env.TURANT_BRAIN_SECRET;
  if (!backend || !key) return error(503);
  const reader = req.body?.getReader();
  if (!reader) return error(400);
  try {
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) { await reader.cancel(); return error(413); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const result = await fetch(backend + '/evidence', {
      method: 'POST', body: bytes, redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { 'content-type': mime, 'x-turant-key': key, 'x-client-ip': (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].slice(0, 64) },
    });
    if (!result.ok) return error(result.status >= 500 ? 503 : result.status);
    return new Response(await result.text(), { status: 200, headers });
  } catch { return error(503); }
}
