// The WebKit port requires HTTPS to send Secure cookies on loopback.
import { preview } from 'vite';
import { readFileSync } from 'node:fs';
const https = process.env.TURANT_E2E_CERT
  ? {
      cert: readFileSync(process.env.TURANT_E2E_CERT),
      key: readFileSync(process.env.TURANT_E2E_KEY),
    }
  : undefined;
// Serve the chat fixture over HTTP so it also works with a controlling WebKit service worker.
const chatFixture = {
  name: 'e2e-chat',
  configurePreviewServer(server) {
    server.middlewares.use('/api/chat', (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      const available = req.headers.cookie?.split('; ').includes('mock_chat=1') ?? false;
      if (req.method === 'GET') return res.end(JSON.stringify({ available }));
      if (!available || req.method !== 'POST') {
        res.statusCode = 503;
        return res.end('{}');
      }
      res.end(JSON.stringify({
        reply: 'I found a source for your question.',
        sources: [{ title: 'Test source', url: 'https://example.test/guide' }],
      }));
    });
  },
};
await preview({ plugins: [chatFixture], preview: { host: 'localhost', port: 4300, strictPort: true, https } });
