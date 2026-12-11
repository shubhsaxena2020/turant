// Compile the actual app entry point for an isolated functional replay. Web Speech is driven by the browser harness.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../prototype/package.json', import.meta.url));
const { build } = require('esbuild');
await build({
  entryPoints: [process.argv[2]], outfile: process.argv[3], bundle: true, platform: 'browser',
  format: 'esm', jsx: 'automatic', nodePaths: [require.resolve.paths('react')[0]],
  loader: { '.css': 'empty' }, external: ['@huggingface/transformers'],
  define: { 'import.meta.env.PROD': 'false', 'process.env.NODE_ENV': '"production"' },
});
