// Loopback HTTP front for the demo browser and the authenticated site proxy.
import { createServer } from 'node:http';
import { gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import { browserOrigins, browserAccess } from './origins.mjs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { cleanRequest, converse, routerLLM } from './brain.mjs';
import { converseCall, routerStream } from './call.mjs';
import { PROXY_PROVIDERS, searchChain } from './search.mjs';
import { readPage } from './tools.mjs';
import { turnRunner } from './turns.mjs';
import { repairUtterance, routerRepair } from './repair.mjs';
import { localSttReady, transcribeRemote } from './stt.mjs';
import { evidenceVision } from './evidenceVision.mjs';
import { communications } from './comms/service.mjs';
import { agentRoute } from './agent.mjs';
import { metrics } from './admin.mjs';
import { createTts } from './voice.mjs';
import { branchRoute } from './branch.mjs';

// a voice-call turn retried by the site (same turn id) is answered by the run already under way, never run twice
const runTurn = turnRunner();

const SECRET = process.env.TURANT_BRAIN_SECRET ?? '';
const PORT = Number(process.env.BRAIN_PORT ?? 8791);
const origins = browserOrigins(process.env.BRAIN_ALLOWED_ORIGINS);
const comms = communications(process.argv.includes('--demo') ? { ...process.env, COMMS_DEMO_MODE: 'on' } : process.env);
if (!process.env.NINEROUTER_API_KEY) throw new Error('set NINEROUTER_API_KEY');
const router = {
  baseUrl: process.env.NINEROUTER_URL ?? 'http://127.0.0.1:20128/v1',
  apiKey: process.env.NINEROUTER_API_KEY,
  model: process.env.BRAIN_MODEL ?? 'cc/claude-sonnet-5-5',
};
const llm = routerLLM(router);
const llmStream = routerStream(router);
const repair = routerRepair(router);
const proxyResearch = {
  search: query => searchChain(query, PROXY_PROVIDERS),
  read: url => readPage(url, undefined, undefined, process.env.JINA_API_KEY),
};

// Rate limits: per person (client IP passed on by /api/chat) and for everyone together.
const PER_IP = { n: 20, ms: 10 * 60_000 };
const GLOBAL = { n: 400, ms: 60 * 60_000 };
const hits = new Map();
let globalHits = [];
function allowed(ip) {
  const now = Date.now();
  globalHits = globalHits.filter((t) => now - t < GLOBAL.ms);
  const mine = (hits.get(ip) ?? []).filter((t) => now - t < PER_IP.ms);
  if (mine.length >= PER_IP.n || globalHits.length >= GLOBAL.n) return false;
  mine.push(now);
  hits.set(ip, mine);
  globalHits.push(now);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < PER_IP.ms)) hits.delete(k);
  return true;
}

const secretOk = (got) => {
  const a = Buffer.from(String(got ?? ''));
  const b = Buffer.from(SECRET);
  return b.length >= 24 && a.length === b.length && timingSafeEqual(a, b);
};

const send = (res, code, obj) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(obj));
};

let busy = 0;
// While the model is failing (rate-limited, gateway down), /health says so, and the site opens on the guided flow
// instead of an agent that cannot answer. Cleared by the next good reply, or after two minutes (the next probe).
let modelDownUntil = 0;
async function routerHealthy() {
  try {
    const res = await fetch(new URL('/api/health', router.baseUrl), { signal: AbortSignal.timeout(850), redirect: 'error' });
    return res.ok && (await res.json()).ok === true;
  } catch { return false; }
}

function modelError(error) {
  // Keep upstream bodies, user messages and credentials out of diagnostics.
  return /^llm (?:[0-9]{3}|empty)$/.test(error?.message) ? error.message : 'upstream request failed';
}

// Speech-to-text on the Kaggle GPU: raw audio in, { text, ms } out; 503 when the GPU server is not up (the app then
// uses its own recogniser). Its own limiter, so a call's audio does not eat into the chat budget.
const sttHits = new Map();
const unzipAudio = promisify(gunzip);
function stt(req, res, browser) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!browser && !secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'unauthorised' });
  const ip = browser ? req.socket.remoteAddress : String(req.headers['x-client-ip'] ?? 'unknown').slice(0, 64);
  const now = Date.now();
  const mine = (sttHits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (mine.length >= 40) return send(res, 429, { error: 'slow down' });
  mine.push(now);
  sttHits.set(ip, mine);
  if (sttHits.size > 5000) sttHits.clear();
  const q = new URL(req.url ?? '/', 'http://x').searchParams;
  const chunks = [];
  let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size <= 3_000_000) chunks.push(c);
  });
  req.on('end', async () => {
    if (size > 3_000_000) return send(res, 413, { error: 'too large' });
    let audio = Buffer.concat(chunks);
    // The site proxy forwards the opaque body. Limit the decoded WAV as well as the upload.
    if (audio[0] === 0x1f && audio[1] === 0x8b) {
      try { audio = await unzipAudio(audio, { maxOutputLength: 3_000_000 }); }
      catch { return send(res, 400, { error: 'invalid compressed audio' }); }
    }
    let out;
    try {
      out = await transcribeRemote(audio, { lang: q.get('lang') ?? 'en', langs: q.get('langs'), question: (q.get('q') ?? '').slice(0, 200) });
    } catch { return send(res, 400, { error: 'invalid speech languages' }); }
    send(res, out ? 200 : 503, out ?? { error: 'unavailable' });
    // Debug only, off unless TURANT_STT_CAPTURE_DIR is set: keep the received audio and its transcript on this laptop.
    const dir = process.env.TURANT_STT_CAPTURE_DIR;
    if (dir) {
      const stem = `${dir}/${new Date().toISOString().replace(/[:.]/g, '-')}`;
      mkdir(dir, { recursive: true })
        .then(() => Promise.all([writeFile(`${stem}.wav`, audio), writeFile(`${stem}.json`, JSON.stringify({ text: out?.text ?? null, ms: out?.ms ?? null, lang: q.get('lang'), langs: q.get('langs'), q: q.get('q'), bytes: audio.length }))]))
        .catch(() => {});
    }
  });
}

// Spoken replies: text in, ElevenLabs mp3 out (cached on disk, budgeted); any non-200 makes the site use its other voices.
const tts = createTts();
function ttsRoute(req, res, browser) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!browser && !secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'unauthorised' });
  const chunks = [];
  let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size <= 8000) chunks.push(c);
  });
  req.on('end', async () => {
    if (size > 8000) return send(res, 413, { error: 'too large' });
    let text;
    try { text = JSON.parse(Buffer.concat(chunks).toString('utf8')).text; } catch { return send(res, 400, { error: 'bad request' }); }
    const out = await tts.speak(text);
    if (!out.audio) return send(res, out.status, { error: out.error });
    res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': out.audio.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.end(out.audio);
  });
}

const server = createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  if (path === '/v1/admin') {
    if (req.method !== 'GET') return send(res, 405, { error: 'method' });
    if (!secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'unauthorised' });
    return send(res, 200, await metrics.snapshot({ stt: localSttReady, model: routerHealthy, modelDown: () => Date.now() < modelDownUntil }));
  }
  if (['/v1/chat', '/v1/call', '/v1/stt', '/v1/tts', '/v1/evidence', '/agent'].includes(path)) {
    const t0 = Date.now();
    res.on('finish', () => metrics.record(path.replace(/^\/v1/, ''), res.statusCode, Date.now() - t0));
  }
  if (path === '/agent') return agentRoute(req, res, { service: comms, secretOk, send, allowed });
  const browser = ['/v1/health', '/v1/chat', '/v1/call', '/v1/stt', '/v1/tts', '/v1/evidence', '/v1/branch'].includes(path);
  const route = browser ? path.slice(3) : path;
  if (browser) {
    const status = browserAccess(req, res, origins, route === '/health' ? 'GET' : 'POST');
    if (status === 204) { res.writeHead(204); return res.end(); }
    if (status !== 200) return send(res, status, { error: 'browser request denied' });
  }
  if (req.method === 'GET' && route === '/health') {
    const ok = Date.now() >= modelDownUntil && (!browser || await routerHealthy());
    // stt: the laptop's speech server is up, so every phone and laptop can use it instead of its own recogniser
    return send(res, ok ? 200 : 503, ok ? { ok, stt: await localSttReady(), sttGzip: true } : { ok, model: 'unavailable' });
  }
  if (route === '/stt') return stt(req, res, browser);
  if (route === '/tts') return ttsRoute(req, res, browser);
  if (route === '/evidence') return evidenceVision(req, res, { browser, secretOk, allowed, router, send });
  if (route === '/branch') return branchRoute(req, res, { browser, secretOk, allowed, send });
  if (route !== '/chat' && route !== '/call') return send(res, 404, { error: 'not found' });
  const tIn = Date.now();
  // a request id from the site (x-turant-rid), so a slow call can be traced through Vercel, the Funnel and the brain
  const rid = String(req.headers['x-turant-rid'] ?? '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
  const streamed = route === '/call';
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!browser && !secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'unauthorised' });
  const ip = browser ? req.socket.remoteAddress : String(req.headers['x-client-ip'] ?? 'unknown').slice(0, 64);
  if (!allowed(ip)) return send(res, 429, { error: 'slow down' });
  if (busy >= 6) return send(res, 503, { error: 'busy' });
  let size = 0;
  const chunks = [];
  req.on('data', (c) => {
    size += c.length;
    if (res.writableEnded) return;
    if (size > 64_000) {
      send(res, 413, { error: 'too large' });
      chunks.length = 0;
    } else chunks.push(c);
  });
  req.on('end', async () => {
    if (res.writableEnded) return;
    let input;
    let turn = '';
    try {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      turn = typeof body?.turn === 'string' ? body.turn.replace(/[^a-z0-9-]/gi, '').slice(0, 40) : '';
      input = cleanRequest(body);
      if (turn) turn = createHash('sha256').update(JSON.stringify([req.headers.origin, turn, input])).digest('hex');
    } catch (e) {
      return send(res, 400, { error: 'bad request' });
    }
    if (busy >= 6) return send(res, 503, { error: 'busy' });
    busy++;
    const t0 = Date.now();
    const raw = input.messages.at(-1).content;
    const question = input.messages.findLast(m => m.role === 'assistant')?.content;
    const repairLast = () => input.mission ? Promise.resolve(null) : repairUtterance({ question, heard: raw, lang: input.lang, langs: input.langs }, repair);
    if (streamed) {
      // the voice call: one JSON event per line, flushed as it happens
      res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-accel-buffering': 'no' });
      // trace first: where the time went (and the headers go out now, not with the first sentence)
      res.write(JSON.stringify({ t: 'trace', at: 'brain', rid, in: tIn, start: Date.now() }) + '\n');
      let first = 0;
      const tools = [];
      const emit = (ev) => {
        if (ev.t === 'say' && !first) first = Date.now() - t0;
        if (ev.t === 'tool') tools.push(ev.name);
        if (!res.writableEnded) res.write(JSON.stringify(ev) + '\n');
      };
      // a line every 3 s while the turn runs (a slow tool can be silent for 30 s), so the app can tell a quiet turn from a
      // stream whose end was lost
      const beat = setInterval(() => !res.writableEnded && res.write('{"t":"ping"}\n'), 3000);
      try {
        const research = browser || process.argv.includes('--demo') ? undefined : proxyResearch;
        await runTurn(turn, async out => {
          const pending = repairLast().then(text => { if (text) out({ t: 'heard', text, raw }); });
          let done;
          try {
            await converseCall(input, llmStream, event => {
              if (event.t === 'done') done = event;
              else out(event);
            }, research);
          } finally {
            await pending;
          }
          if (done) out(done);
        }, emit);
        modelDownUntil = 0;
        console.log(new Date().toISOString(), 'call', ip.replace(/\d+$/, 'x'), input.lang, `first ${first}ms`, `total ${Date.now() - t0}ms`, tools.join(','), rid ? `rid ${rid} body ${t0 - tIn}ms` : '');
      } catch (e) {
        console.error(new Date().toISOString(), 'call error', modelError(e));
        if (/llm (?:\d{3}|empty)|fetch failed|timeout|aborted/i.test(String(e.message ?? e))) modelDownUntil = Date.now() + 120_000;
        emit({ t: 'error', error: 'brain unavailable' });
      } finally {
        clearInterval(beat);
        busy--;
        res.end();
      }
      return;
    }
    try {
      const [out, heard] = await Promise.all([converse(input, llm), repairLast()]);
      modelDownUntil = 0;
      console.log(new Date().toISOString(), ip.replace(/\d+$/, 'x'), input.lang, `${Date.now() - t0}ms`, out.sources.length ? 'searched' : '', out.guarded ? 'GUARDED' : '');
      send(res, 200, heard ? { ...out, heard } : out);
    } catch (e) {
      console.error(new Date().toISOString(), 'error', modelError(e));
      if (/llm (?:\d{3}|empty)|fetch failed|timeout|aborted/i.test(String(e.message ?? e))) modelDownUntil = Date.now() + 120_000;
      send(res, 502, { error: 'brain unavailable' });
    } finally {
      busy--;
    }
  });
});
server.requestTimeout = 90_000;
comms.phone?.attach(server, secretOk);
server.headersTimeout = 10_000;
server.listen(PORT, '127.0.0.1', () => console.log(`turant brain on 127.0.0.1:${PORT}`));
