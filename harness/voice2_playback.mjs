// Loopback only. Serve the actual call queue and TTS handler for a paired replay.
import http from 'node:http';
import { Readable } from 'node:stream';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(path.join(root, 'prototype/package.json'));
const { build } = require('esbuild');
const temp = mkdtempSync(path.join(tmpdir(), 'voice2-tts-'));
const before = process.argv[2] === 'before';
let app = path.join(root, 'prototype');
if (before) {
  const zip = path.join(temp, 'baseline.tar');
  execFileSync('git', ['archive', '-o', zip, 'e1e1d3f', 'prototype/src/lib', 'prototype/src/i18n', 'prototype/api/tts.ts'], { cwd:root });
  execFileSync('tar', ['-xf', 'baseline.tar'], { cwd:temp });
  app = path.join(temp, 'prototype');
}
const client = await build({ entryPoints:[path.join(app,'src/lib/call.ts')], format:'esm', bundle:true,
  write:false, nodePaths:[path.join(root,'prototype/node_modules')], logLevel:'silent' });
await build({ entryPoints:[path.join(app,'api/tts.ts')], platform:'node', format:'cjs', bundle:true,
  plugins:[{name:'installed-tts',setup(b){b.onResolve({filter:/^msedge-tts$/},()=>({path:require.resolve('msedge-tts'),external:true}));}}],
  outfile:path.join(temp,'api.cjs') });
const { GET } = require(path.join(temp,'api.cjs'));
const server = http.createServer(async (req,res) => {
  const url = new URL(req.url,'http://127.0.0.1:4500');
  if (url.pathname === '/call.js') {
    res.setHeader('content-type','text/javascript'); res.end(client.outputFiles[0].contents);
  } else if (url.pathname === '/api/tts') {
    const r = await GET(new Request(url,{headers:req.headers}));
    res.writeHead(r.status,Object.fromEntries(r.headers));
    if (r.body) Readable.fromWeb(r.body).on('error',()=>res.destroy()).pipe(res);
    else res.end();
  } else if (/^\/voices\/[a-zA-Z0-9_-]+\/[a-z0-9-]+\.mp3$/.test(url.pathname) && existsSync(path.join(app,'public',url.pathname))) {
    res.writeHead(200,{'content-type':'audio/mpeg'}); res.end(readFileSync(path.join(app,'public',url.pathname)));
  } else if (url.pathname === '/') {
    res.writeHead(200,{'content-type':'text/html'}); res.end('<button>Start</button>');
  } else {
    res.writeHead(404); res.end();
  }
});
server.listen(4500,'127.0.0.1',()=>console.log('ready'));
process.stdin.resume();
process.stdin.on('end',()=>server.close(()=>{rmSync(temp,{recursive:true,force:true});process.exit(0);}));
