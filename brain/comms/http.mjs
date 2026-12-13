const hits = new Map();
function limited(ip) {
  const minute = Math.floor(Date.now() / 60000);
  if (hits.get(ip)?.minute !== minute) hits.set(ip, { minute, count: 0 });
  if (hits.size > 2000) for (const [k,v] of hits) if (v.minute !== minute) hits.delete(k);
  return ++hits.get(ip).count > 90;
}

export async function agentRoute(req, res, { service, secretOk, send }) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  if (!secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'Unauthorized.' });
  if (limited(String(req.headers['x-client-ip'] ?? req.socket.remoteAddress).slice(0, 64))) return send(res, 429, { error: 'Try again in a minute.' });
  try {
    let size = 0;
    const parts = [];
    for await (const c of req) {
      if ((size += c.length) > 64000) return send(res, 413, { error: 'Request too large.' });
      parts.push(c);
    }
    const b = JSON.parse(Buffer.concat(parts).toString('utf8')), session = req.headers['x-comms-session'];
    if (b.action !== 'stream') return send(res, 200, await service.dispatch(session, b));
    let cursor = b.cursor;
    const until = Date.now() + 15000;
    do {
      const update = await service.dispatch(session, { action: 'status', caseId: b.caseId, cursor, wait: res.headersSent });
      if (res.destroyed) return;
      if (!res.headersSent) res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'private, no-store', 'x-accel-buffering': 'no' });
      res.write(JSON.stringify(update) + '\n');
      cursor = update.cursor;
    } while (!res.destroyed && Date.now() < until);
    res.end();
  } catch (e) {
    if (res.headersSent) return res.end();
    const msg = e instanceof SyntaxError ? 'Invalid JSON.' : e.message;
    // Provider and transport exceptions may carry URLs or response bodies.
    const safe = typeof msg === 'string' && /^[a-z0-9 ,.'-]{1,150}$/i.test(msg) ? msg : 'Communications unavailable.';
    send(res, 400, { error: safe });
  }
}
