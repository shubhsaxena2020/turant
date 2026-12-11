// The WebKit port requires HTTPS to send Secure cookies on loopback.
import { preview } from 'vite';
import { readFileSync } from 'node:fs';
const https = process.env.TURANT_E2E_CERT
  ? {
      cert: readFileSync(process.env.TURANT_E2E_CERT),
      key: readFileSync(process.env.TURANT_E2E_KEY),
    }
  : undefined;
await preview({ preview: { host: 'localhost', port: 4300, strictPort: true, https } });
