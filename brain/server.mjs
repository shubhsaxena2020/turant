// HTTP front for the brain. Runs on the laptop next to 9Router; reached from the Turant site's /api/chat through a
// Tailscale Funnel. Only POST /chat (with the shared secret) and GET /health exist.
//
//   TURANT_BRAIN_SECRET=...  NINEROUTER_API_KEY=...  node brain/server.mjs
//
// Optional: NINEROUTER_URL (default http://127.0.0.1:20128/v1), BRAIN_MODEL (cc/claude-sonnet-5-5), BRAIN_PORT (8791).
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { cleanRequest, converse, routerLLM } from './brain.mjs';
import { converseCall, routerStream } from './call.mjs';
import { turnRunner } from './turns.mjs';

// a voice-call turn retried by the site (same turn id) is answered by the run already under way, never run twice
const runTurn = turnRunner();

const SECRET = process.env.TURANT_BRAIN_SECRET ?? '';
const PORT = Number(process.env.BRAIN_PORT ?? 8791);
if (SECRET.length < 24) throw new Error('set TURANT_BRAIN_SECRET (24+ characters)');
if (!process.env.NINEROUTER_API_KEY) throw new Error('set NINEROUTER_API_KEY');
const llm = routerLLM({
  baseUrl: process.env.NINEROUTER_URL ?? 'http://127.0.0.1:20128/v1',
  apiKey: process.env.NINEROUTER_API_KEY,
  model: process.env.BRAIN_MODEL ?? 'cc/claude-sonnet-5-5',
});
const llmStream = routerStream({
  baseUrl: process.env.NINEROUTER_URL ?? 'http://127.0.0.1:20128/v1',
  apiKey: process.env.NINEROUTER_API_KEY,
  model: process.env.BRAIN_MODEL ?? 'cc/claude-sonnet-5-5',
});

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
  return a.length === b.length && timingSafeEqual(a, b);
};

const send = (res, code, obj) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(obj));
};

let busy = 0;
// While the model is failing (rate-limited, gateway down), /health says so, and the site opens on the guided flow
// instead of an agent that cannot answer. Cleared by the next good reply, or after two minutes (the next probe).
let modelDownUntil = 0;
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (req.method === 'GET' && url.pathname === '/health') return Date.now() < modelDownUntil ? send(res, 503, { ok: false, model: 'unavailable' }) : send(res, 200, { ok: true });
  if (url.pathname !== '/chat' && url.pathname !== '/call') return send(res, 404, { error: 'not found' });
  const tIn = Date.now();
  // a request id from the site (x-turant-rid), so a slow call can be traced through Vercel, the Funnel and the brain
  const rid = String(req.headers['x-turant-rid'] ?? '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
  const streamed = url.pathname === '/call';
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'unauthorised' });
  const ip = String(req.headers['x-client-ip'] ?? 'unknown').slice(0, 64);
  if (!allowed(ip)) return send(res, 429, { error: 'slow down' });
  if (busy >= 6) return send(res, 503, { error: 'busy' });
  let size = 0;
  const chunks = [];
  req.on('data', (c) => {
    size += c.length;
    if (size > 64_000) {
      send(res, 413, { error: 'too large' });
      req.destroy();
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
    } catch (e) {
      return send(res, 400, { error: String(e.message ?? 'bad request').slice(0, 60) });
    }
    busy++;
    const t0 = Date.now();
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
        await runTurn(turn, (out) => converseCall(input, llmStream, out), emit);
        modelDownUntil = 0;
        console.log(new Date().toISOString(), 'call', ip.replace(/\d+$/, 'x'), input.lang, `first ${first}ms`, `total ${Date.now() - t0}ms`, tools.join(','), rid ? `rid ${rid} body ${t0 - tIn}ms` : '', turn ? `turn ${turn}` : '');
      } catch (e) {
        console.error(new Date().toISOString(), 'call error', String(e.message ?? e).slice(0, 120));
        if (/llm (429|5\d\d)|fetch failed|timeout|aborted/i.test(String(e.message ?? e))) modelDownUntil = Date.now() + 120_000;
        emit({ t: 'error', error: 'brain unavailable' });
      } finally {
        clearInterval(beat);
        busy--;
        res.end();
      }
      return;
    }
    try {
      const out = await converse(input, llm);
      modelDownUntil = 0;
      console.log(new Date().toISOString(), ip.replace(/\d+$/, 'x'), input.lang, `${Date.now() - t0}ms`, out.sources.length ? 'searched' : '', out.guarded ? 'GUARDED' : '');
      send(res, 200, out);
    } catch (e) {
      console.error(new Date().toISOString(), 'error', String(e.message ?? e).slice(0, 120));
      if (/llm (429|5\d\d)|fetch failed|timeout|aborted/i.test(String(e.message ?? e))) modelDownUntil = Date.now() + 120_000;
      send(res, 502, { error: 'brain unavailable' });
    } finally {
      busy--;
    }
  });
});
server.requestTimeout = 90_000;
server.headersTimeout = 10_000;
server.listen(PORT, '127.0.0.1', () => console.log(`turant brain on 127.0.0.1:${PORT}`));
