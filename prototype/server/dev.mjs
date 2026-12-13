import { handler, handles } from './http.mjs';
import { pipeline } from 'node:stream/promises';
import { GET as speech } from '../api/tts.ts';
import * as agent from '../api/agent.ts';
import { GET as admin } from '../api/admin.ts';

export function accountApi() {
  function install(server) {
    server.middlewares.use(async (req, res, next) => {
      if (req.url.split('?')[0] !== '/api/agent') return next();
      if (!['GET','POST'].includes(req.method)) { res.writeHead(405); return res.end(); }
      try {
        const request = new Request('http://' + req.headers.host + req.url, {
          method: req.method, headers: req.headers, ...(req.method === 'POST' && { body: req, duplex: 'half' }),
        });
        const response = await agent[req.method](request);
        res.writeHead(response.status, Object.fromEntries(response.headers));
        if (response.body) await pipeline(response.body, res);
        else res.end();
      } catch { if (!res.headersSent) res.writeHead(503); res.end(); }
    });
    // Local-only: lets the admin console run against the in-memory account store (Vercel serves /api/admin in production).
    server.middlewares.use(async (req, res, next) => {
      if (req.url.split('?')[0] !== '/api/admin' || req.method !== 'GET') return next();
      try {
        const response = await admin(new Request('http://' + req.headers.host + req.url, { headers: req.headers }));
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      } catch { if (!res.headersSent) res.writeHead(503); res.end(); }
    });
    // The local demo uses Vite preview, so it needs the same voice endpoint as the hosted app.
    server.middlewares.use(async (req, res, next) => {
      if (req.url.split('?')[0] !== '/api/tts') return next();
      if (req.method !== 'GET') { res.writeHead(405, { Allow: 'GET' }); return res.end(); }
      try {
        const response = await speech(new Request('http://localhost' + req.url, { headers: {
          'x-turant': req.headers['x-turant'] ?? '', 'x-forwarded-for': req.socket.remoteAddress ?? '',
        } }));
        res.writeHead(response.status, Object.fromEntries(response.headers));
        if (response.body) await pipeline(response.body, res);
        else res.end();
      } catch {
        if (!res.headersSent) res.writeHead(502);
        res.end();
      }
    });
    server.middlewares.use((req, res, next) => (handles(req.url.split('?')[0]) ? handler(req, res) : next()));
  }
  return { name: 'turant-local-accounts', configureServer: install, configurePreviewServer: install };
}
