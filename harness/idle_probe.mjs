// Does Chrome's connection to the site go dead after it sits idle? Opens the site in a headless Chromium (own temporary
// profile), then fetches a small static file after idle gaps of increasing length and times each fetch. A fetch that
// takes ~10 s means it was sent on a dead connection and Chrome re-sent it on a new one. Static files only: nothing
// reaches the brain.
//   node harness/idle_probe.mjs <share url> [--gaps 1,3,5,8,12,20,30] [--rounds 2] [--path /icon.svg] [--netlog file.json]
import { createRequire } from 'node:module';
import { existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '..', 'round2-kit', 'demo-video', 'package.json'));
const { chromium } = require('playwright-core');
const argv = process.argv.slice(2);
const flag = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const share = argv[0];
if (!share || share.startsWith('--')) throw new Error('usage: node harness/idle_probe.mjs <share url> [--gaps 1,3,5] [--rounds 2]');
const gaps = flag('--gaps', '1,3,5,8,12,20,30').split(',').map(Number);
const rounds = Number(flag('--rounds', 2));
const path = flag('--path', '/icon.svg'); // another site: pass its own small file, e.g. --path /favicon.ico
// --alt https://a.vercel.app,https://b.vercel.app: the same fetch to other origins at the same moment (no-cors, so any
// answer counts): does a request to another origin get its own connection, or share the main one and stall with it?
const alts = flag('--alt', '').split(',').filter(Boolean);

function findChrome() {
  const b = join(homedir(), 'AppData', 'Local', 'ms-playwright');
  for (const d of readdirSync(b).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse())
    for (const sub of ['chrome-win64', 'chrome-win']) if (existsSync(join(b, d, sub, 'chrome.exe'))) return join(b, d, sub, 'chrome.exe');
  throw new Error('no Chromium');
}

const netlog = flag('--netlog', ''); // write Chrome's own network log (chrome://net-export format) to this file
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: netlog ? [`--log-net-log=${netlog}`, '--net-log-capture-mode=Default'] : [] });
const page = await browser.newPage();
await page.goto(share, { waitUntil: 'networkidle' });
for (let r = 0; r < rounds; r++) {
  for (const gap of gaps) {
    const row = await page.evaluate(async ([gap, path, alts]) => {
      await new Promise((ok) => setTimeout(ok, gap * 1000));
      const url = `${path}?probe=${Math.random().toString(36).slice(2)}`;
      const ta = performance.now();
      const altRuns = alts.map((o) =>
        fetch(`${o}${url}&alt=1`, { cache: 'no-store', mode: 'no-cors' }).then(
          () => Math.round(performance.now() - ta),
          () => -1,
        ),
      );
      // the same fetch without cookies, at the same moment: Chrome keeps cookie-less requests in a separate connection
      // pool, so this shows whether a second connection would have been healthy while the main one was dead
      const t1 = performance.now();
      const twin = fetch(`${url}&twin=1`, { cache: 'no-store', credentials: 'omit' }).then(
        (r) => ({ ms: Math.round(performance.now() - t1), status: r.status }),
        () => ({ ms: Math.round(performance.now() - t1), status: 'error' }),
      );
      const t0 = performance.now();
      const res = await fetch(url, { cache: 'no-store' });
      await res.text();
      const ms = Math.round(performance.now() - t0);
      const other = await twin;
      const e = performance.getEntriesByName(new URL(url, location.href).href).pop();
      const altMs = await Promise.all(altRuns);
      return { gap, ms, twinMs: other.ms, twinStatus: other.status, altMs, status: res.status, proto: e?.nextHopProtocol ?? '?', newConn: e ? e.connectStart > 0 && e.connectEnd > e.connectStart : null };
    }, [gap, path, alts]);
    console.log(`round ${r} idle ${String(row.gap).padStart(2)} s -> fetch ${String(row.ms).padStart(5)} ms  ${row.proto}  status ${row.status} | cookie-less twin ${String(row.twinMs).padStart(5)} ms (${row.twinStatus})${row.altMs.length ? ' | other origins ' + row.altMs.map((x) => String(x).padStart(5)).join(' ') + ' ms' : ''}${row.ms > 5000 ? '  <-- DEAD CONNECTION' : ''}`);
  }
}
await browser.close();
