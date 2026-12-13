import { commsRoute } from './comms/http.mjs';
import { portalRoute } from './portalAgent.mjs';
import { trailRoute } from './trail.mjs';
import { metrics } from './admin.mjs';

export async function agentRoute(req, res, deps) {
  const { send, secretOk } = deps;
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  if (!secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'Unauthorized.' });
  const chunks = [];
  let size = 0;
  let body;
  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 64000) return send(res, 413, { error: 'Request too large.' });
      chunks.push(chunk);
    }
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch { return send(res, 400, { error: 'Invalid JSON.' }); }
  if (!['status','stream'].includes(body?.action)) metrics.agent(body?.agent === 'portal' ? 'portal' : body?.action === 'trail' ? 'trail' : 'comms');
  if (body?.agent === 'portal') {
    if (size > 24000) return send(res, 413, { error: 'Request too large.' });
    const { agent, ...input } = body;
    return portalRoute(req, res, input, deps);
  }
  if (!body || typeof body.action !== 'string' || body.agent !== undefined) return send(res, 400, { error: 'Invalid agent action.' });
  if (body.action === 'trail') {
    if (size > 2048) return send(res, 413, { error: 'Request too large.' });
    return trailRoute(req, res, body, deps).catch(() => res.destroy());
  }
  return commsRoute(req, res, body, deps);
}
