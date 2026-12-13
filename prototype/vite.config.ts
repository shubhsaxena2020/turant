import { accountApi } from './server/dev.mjs';
/// <reference types="vitest" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Tiny hand-written service-worker plugin: emits sw.js with the full list of
// built files so the app shell, translations and extraction rules are cached
// on the very first visit (works offline afterwards).
function serviceWorker(): Plugin {
  return {
    name: 'turant-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      // Large files (the in-page Whisper runtime, loaded only when needed) stay out of the install-time cache.
      const size = (f: string) => {
        const o = bundle[f] as { code?: string; source?: string | Uint8Array };
        return o.code?.length ?? (typeof o.source === 'string' ? o.source.length : o.source?.byteLength ?? 0);
      };
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map') && !/^assets\/scene-/.test(f) && size(f) < 1_000_000);
      const template = readFileSync(fileURLToPath(new URL('./src/sw-template.js', import.meta.url)), 'utf8');
      // self-hosted fonts live in public/fonts, outside the bundle
      const fonts = readdirSync(fileURLToPath(new URL('./public/fonts', import.meta.url))).filter((f) => f.endsWith('.woff2'));
      const precache = ['./', ...files.map((f) => './' + f), ...fonts.map((f) => './fonts/' + f), ...['mode-0.webp','mode-1.webp','mode-2.webp','mode-3.webp','coin.webp','bank.webp','clock.webp','document.webp','phone.webp','shield.webp','grain.png','mark.svg'].map(f => './head/' + f), './manifest.webmanifest', './icon.svg'];
      const source = template
        .replace('__CACHE_NAME__', 'turant-' + Date.now().toString(36))
        .replace('__PRECACHE__', JSON.stringify(precache));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: '/',
  // Safari 14 is the first Safari target that accepts the lazy speech runtime's BigInt literals.
  build: { target: ['chrome69', 'safari14'], cssTarget: ['chrome69', 'safari12'] },
  plugins: [accountApi(), react(), serviceWorker()],
  // Cross-origin isolation (same headers as vercel.json / nginx.conf): multi-threaded in-page Whisper.
  server: { headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' } },
  preview: { headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' } },
  test: {
    include: ['src/**/*.test.{ts,jsx}', 'api/**/*.test.ts'],
    environment: 'node',
  },
});
