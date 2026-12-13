// Only this same-origin proxy holds the brain key. Google returns to its GET route.
const headers = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const json = (status: number, body: unknown) => Response.json(body, { status, headers });
const actions = new Set(['status','stream','oauth_start','disconnect','prepare','confirm','simulate_reply','outbox_letter','stop']);

async function proxy(req: Request, callback = false) {
  const url = new URL(req.url);
  const local = url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname) && !process.env.VERCEL;
  const name = local ? 'turant_comms_local' : '__Host-turant_comms';
  if (!local && url.protocol !== 'https:') return json(403, { error: 'Use HTTPS.' });
  if (!callback && (req.headers.get('origin') !== url.origin || req.headers.get('content-type')?.split(';')[0] !== 'application/json')) return json(403, { error: 'Invalid origin or content type.' });
  const brain = process.env.TURANT_BRAIN_URL?.replace(/\/$/, ''), key = process.env.TURANT_BRAIN_SECRET;
  if (!brain || !key || key.length < 24) return json(503, { error: 'Communications brain is offline.' });
  const cookie = req.headers.get('cookie')?.split(/;\s*/).find(s => s.startsWith(name + '='))?.slice(name.length + 1);
  const session = /^[a-f0-9-]{36}$/.test(cookie ?? '') ? cookie! : undefined;
  if (callback && (!session || !url.searchParams.get('state') || !url.searchParams.get('code'))) return json(400, { error: 'Gmail sign-in was cancelled or expired. Return to your case.' });
  let body;
  if (callback) body = { action: 'oauth_finish', state: url.searchParams.get('state'), code: url.searchParams.get('code') };
  else {
    if (Number(req.headers.get('content-length') ?? 0) > 64000) return json(413, { error: 'Request too large.' });
    const reader = req.body?.getReader();
    if (!reader) return json(400, { error: 'Empty request.' });
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.byteLength) > 64000) { await reader.cancel(); return json(413, { error: 'Request too large.' }); }
      chunks.push(value);
    }
    try { body = JSON.parse(await new Blob(chunks).text()); } catch { return json(400, { error: 'Invalid JSON.' }); }
    if (!actions.has(body?.action)) return json(400, { error: 'Unknown communications action.' });
    if (!session && body.action !== 'status') return json(401, { error: 'Reopen communications on this device.' });
  }
  const id = session ?? crypto.randomUUID();
  try {
    const r = await fetch(brain + '/agent', { method: 'POST', redirect: 'error', body: JSON.stringify(body),
      headers: { 'content-type': 'application/json', 'x-turant-key': key, 'x-comms-session': id, 'x-client-ip': (req.headers.get('x-forwarded-for') ?? '').split(',')[0].slice(0,64) },
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(30000)]) });
    if (callback) {
      if (!r.ok) return json(400, { error: 'Gmail sign-in could not finish. Return to the case and reconnect.' });
      const { caseId } = await r.json();
      if (typeof caseId !== 'string' || !/^[\w-]{1,100}$/.test(caseId)) return json(400, { error: 'Invalid case.' });
      return new Response(null, { status: 303, headers: { ...headers, location: '/report?mission=' + encodeURIComponent(caseId) } });
    }
    const out = new Headers({ ...headers, 'content-type': r.headers.get('content-type') ?? 'application/json' });
    if (!session && r.ok) out.set('set-cookie', name + '=' + id + '; Max-Age=86400; Path=/; HttpOnly; SameSite=Lax' + (local ? '' : '; Secure'));
    return new Response(r.body, { status: r.status, headers: out });
  } catch { return json(503, { error: 'Communications brain is unavailable. Check activity before retrying.' }); }
}
export const POST = (req: Request) => proxy(req);
export const GET = (req: Request) => proxy(req, true);
