import { handler, handles } from './http.mjs';
import { pipeline } from 'node:stream/promises';
import { GET as speech } from '../api/tts.ts';

export function accountApi() {
  function install(server) {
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
