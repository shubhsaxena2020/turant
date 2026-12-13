// Isolated loopback Vite app with the real site handlers, including the opaque STT proxy.
// Usage and environment are documented in VOICE_TUNE.md.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pipeline } from 'node:stream/promises';

const [appPath, portArg, brainArg] = process.argv.slice(2);
const port = Number(portArg), brainPort = Number(brainArg);
if (![port, brainPort].every(p => Number.isInteger(p) && p >= 1024 && p <= 65535 && ![4400, 8791, 8792, 20128].includes(p)) || port === brainPort)
  throw new Error('Choose two distinct non-demo ports');
const root = resolve(appPath);
const cacheDir = resolve('harness/.voice-e2e/vite-' + port);
process.chdir(root);
process.env.TURANT_BRAIN_URL = process.env.VITE_LOCAL_BRAIN_URL = 'http://127.0.0.1:' + brainPort;
if (!process.env.TURANT_BRAIN_SECRET) throw new Error('Load the isolated brain secret');
const { createServer } = await import(pathToFileURL(resolve('node_modules/vite/dist/node/index.js')));
const server = await createServer({ root, cacheDir, server: { host: 'localhost', port, strictPort: true, hmr: false },
  plugins: [{ name: 'voice-test-site-routes', configureServer(vite) {
    vite.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, 'http://localhost:' + port);
      const route = /^\/api\/(chat|stt|call)$/.exec(url.pathname);
      if (!route) return next();
      try {
        const api = await vite.ssrLoadModule('/api/' + route[1] + '.ts');
        if (!['GET', 'POST'].includes(req.method) || !api[req.method]) { res.writeHead(405); return res.end(); }
        const request = new Request(url, { method: req.method, headers: req.headers,
          ...(req.method === 'POST' && { body: req, duplex: 'half' }) });
        const reply = await api[req.method](request);
        res.writeHead(reply.status, Object.fromEntries(reply.headers));
        if (reply.body) await pipeline(reply.body, res);
        else res.end();
      } catch {
        if (!res.headersSent) res.writeHead(502);
        res.end();
      }
    });
  } }],
});
await server.listen();
server.printUrls();
