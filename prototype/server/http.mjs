import { createAccounts } from './accounts.mjs';
import { MemoryStore, PostgresStore } from './storage.mjs';

const routes = {
  '/api/auth/signup': { POST: 'signup' },
  '/api/auth/signin': { POST: 'signin' },
  '/api/auth/refresh': { POST: 'refresh' },
  '/api/auth/signout': { POST: 'signout' },
  '/api/auth/signout-all': { POST: 'signout-all' },
  '/api/profile': { GET: 'profile', PUT: 'save' },
  '/api/profile/export': { GET: 'export' },
  '/api/account': { DELETE: 'delete' },
};
let shared;
/** One store and service per server instance, shared by the account routes and the admin console. */
export function getAccounts() {
  if (!shared) {
    const store = process.env.DATABASE_URL ? new PostgresStore(process.env.DATABASE_URL) : new MemoryStore();
    const service = createAccounts(store, process.env.JWT_SECRET, {
      ttl:
        !process.env.VERCEL && process.env.NODE_ENV === 'test'
          ? Number(process.env.TURANT_TEST_TTL || 900)
          : 900,
    });
    shared = { store, service };
  }
  return shared;
}
export function handles(path) {
  return Object.hasOwn(routes, path);
}
export async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Type', 'application/json');
  const send = (code, body) => {
    res.statusCode = code;
    res.end(JSON.stringify(body));
  };
  const path = req.url.split('?')[0];
  const action = routes[path]?.[req.method];
  if (!action) return send(handles(path) ? 405 : 404, { error: 'Unavailable.' });
  try {
    let body = {};
    if (req.method !== 'GET') {
      const host = req.headers[':authority'] ?? req.headers.host;
      const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && !process.env.VERCEL;
      const expected = (local && !req.socket.encrypted ? 'http://' : 'https://') + host;
      if (req.headers.origin !== expected || req.headers['x-turant-client'] !== '1')
        return send(403, { error: 'Invalid origin.' });
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
        return send(415, { error: 'Use JSON.' });
      let raw = req.body;
      if (raw === undefined) {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 8192) return send(413, { error: 'Request too large.' });
          chunks.push(chunk);
        }
        raw = Buffer.concat(chunks).toString();
      }
      try {
        body = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch {
        return send(400, { error: 'Invalid JSON.' });
      }
      if (!body || typeof body !== 'object' || Array.isArray(body) || JSON.stringify(body).length > 8192)
        return send(400, { error: 'Invalid body.' });
    }
    const { service } = getAccounts();
    const refresh = /(?:^|;\s*)turant_refresh=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
    const ip = process.env.VERCEL
      ? String(req.headers['x-vercel-forwarded-for'] ?? '').split(',')[0]
      : req.socket.remoteAddress;
    const r = await service(action, {
      body,
      ip,
      userAgent: req.headers['user-agent'],
      refresh,
      access: req.headers.authorization?.replace(/^Bearer /, ''),
    });
    if (r.refresh !== undefined)
      res.setHeader(
        'Set-Cookie',
        `turant_refresh=${r.refresh}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=${r.refresh ? 2592000 : 0}`,
      );
    send(r.status, r.body);
  } catch {
    send(503, { error: 'Accounts are temporarily unavailable.' });
  }
}
