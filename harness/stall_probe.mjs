// Where do slow voice-call requests stall? Sends N real /api/call requests to a deployed preview, each with a request id,
// and splits the time with the trace lines that /api/call (Vercel) and the brain put at the start of the stream.
//   node harness/stall_probe.mjs <share url> [--n 40] [--name tag]
// Requests go in pairs (the second 3 s after the first finishes) with ~55 s idle between pairs: back-to-back and cold
// connections both get measured, and the brain's limit of 20 requests per 10 minutes per address is respected.
// Clocks: the client and the brain are this laptop; Vercel's clock is NTP-synced, so cross-clock hops are good to ~50 ms.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const share = argv[0];
if (!share || share.startsWith('--')) throw new Error('usage: node harness/stall_probe.mjs <share url> [--n 40] [--name tag]');
const N = Number(flag('--n', 40));
const name = flag('--name', 'probe');
const STALL_MS = 8000;
const origin = new URL(share).origin;

// the share link sets the preview's access cookie on the first visit
const first = await fetch(share, { redirect: 'manual' });
const cookie = (first.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
if (!cookie) console.warn('no cookie from the share link: requests may get 401');

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function one(i) {
  const rid = `p${i}-${Math.random().toString(36).slice(2, 8)}`;
  const row = { i, rid, send: Date.now() };
  try {
    const r = await fetch(origin + '/api/call', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, cookie, 'x-turant-rid': rid },
      body: JSON.stringify({ lang: 'en-IN', report: '', messages: [{ role: 'user', content: `Just say hello in one short sentence. (${i})` }] }),
      signal: AbortSignal.timeout(80_000),
    });
    row.headers = Date.now();
    row.status = r.status;
    if (!r.ok || !r.body) return row;
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!row.firstByte) row.firstByte = Date.now();
      buf += dec.decode(value, { stream: true });
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, k);
        buf = buf.slice(k + 1);
        let ev;
        try {
          ev = JSON.parse(line);
        } catch {
          continue;
        }
        if (ev.t === 'trace') row[ev.at] = ev;
        if (ev.t === 'say' && !row.say) row.say = Date.now();
        if (ev.t === 'done' || ev.t === 'error') row.done = Date.now();
      }
    }
  } catch (e) {
    row.error = String(e.name === 'TimeoutError' ? 'timeout 80 s' : (e.message ?? e)).slice(0, 80);
  }
  row.end = Date.now();
  return row;
}

/** Milliseconds spent in each hop (null when that point was never reached). */
function hops(r) {
  const d = (a, b) => (a != null && b != null ? b - a : null);
  return {
    toFn: d(r.send, r.fn?.in), // laptop -> Vercel function (clocks differ)
    fnBody: d(r.fn?.in, r.fn?.fetch), // function reads the request body
    toBrain: d(r.fn?.fetch, r.brain?.in), // function -> Funnel -> brain (clocks differ)
    brainBody: d(r.brain?.in, r.brain?.start), // brain reads the body
    brainToFnHeaders: d(r.brain?.start, r.fn?.headers), // brain's first write -> function has the response headers
    fnFirstByte: d(r.fn?.headers, r.fn?.first),
    toClient: d(r.fn?.first, r.firstByte), // function -> laptop (clocks differ)
    model: d(r.firstByte, r.say), // first sentence
    total: d(r.send, r.end),
    firstByte: d(r.send, r.firstByte),
  };
}

const rows = [];
for (let i = 0; i < N; i++) {
  const r = await one(i);
  r.hops = hops(r);
  rows.push(r);
  const h = r.hops;
  const slow = r.error || r.status !== 200 || h.firstByte == null || h.firstByte > STALL_MS;
  console.log(
    `${slow ? 'SLOW' : 'ok  '} #${i} ${r.rid} status ${r.status ?? '-'} firstByte ${h.firstByte ?? '-'} ms | toFn ${h.toFn} fnBody ${h.fnBody} toBrain ${h.toBrain} brainBody ${h.brainBody} brain->fnHeaders ${h.brainToFnHeaders} fnFirstByte ${h.fnFirstByte} toClient ${h.toClient} | first sentence +${h.model} total ${h.total}${r.error ? ' ' + r.error : ''}`,
  );
  await sleep(i % 2 === 0 ? 3000 : 55_000);
}

const pct = (xs, p) => {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b);
  return v.length ? v[Math.min(v.length - 1, Math.floor((p / 100) * v.length))] : null;
};
const keys = Object.keys(rows[0].hops);
const summary = Object.fromEntries(keys.map((k) => [k, { p50: pct(rows.map((r) => r.hops[k]), 50), p95: pct(rows.map((r) => r.hops[k]), 95), max: pct(rows.map((r) => r.hops[k]), 100) }]));
const slow = rows.filter((r) => r.error || r.status !== 200 || r.hops.firstByte == null || r.hops.firstByte > STALL_MS);
console.log('\nper hop (ms): p50 / p95 / max');
for (const k of keys) console.log(`  ${k.padEnd(17)} ${summary[k].p50} / ${summary[k].p95} / ${summary[k].max}`);
console.log(`\nslow or failed: ${slow.length} of ${rows.length}` + (slow.length ? ': ' + slow.map((r) => `#${r.i} ${r.rid}`).join(', ') : ''));
mkdirSync(join(here, 'reports'), { recursive: true });
writeFileSync(join(here, 'reports', `stall_${name}.json`), JSON.stringify({ when: new Date().toISOString(), share: origin, n: N, summary, rows }, null, 2));
