// Voice-call eval: real calls against a deployed Turant, spoken by edge-tts voices through the page's microphone.
//   node harness/call_eval.mjs <url> [--set dev|heldout|all] [--only id,id] [--name tag] [--headed]
// <url>: the site (a share link for a protected preview works: its cookie is set on the first visit).
//
// How the microphone works: getUserMedia returns a stream from a page AudioContext; the harness plays each turn's clip
// into it when the app is listening (or, for barge-in, 1.5 s into Turant's reply). Everything after the microphone is
// the real app: its voice meter, the in-page Whisper (?speech=whisper; Chrome's own recogniser needs Google's servers),
// /api/call, the brain, the model, /api/tts and the audio element. Chromium plays Turant's voice to a null output.
//
// Per case it records: what the app heard, the tools used, the reply, time to Turant's first audible word (from the
// end of the person's turn, i.e. after speech recognition) and the recognition time, pass/fail per expectation, and a
// screenshot. Writes harness/reports/call_<name>.json and .md.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { score, tally } from './call_score.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '..', 'round2-kit', 'demo-video', 'package.json'));
const { chromium } = require('playwright-core');

const argv = process.argv.slice(2);
const flag = (k, d) => {
  const i = argv.indexOf(k);
  return i >= 0 ? argv[i + 1] : d;
};
const base = argv[0];
if (!base || base.startsWith('--')) throw new Error('usage: node harness/call_eval.mjs <url> [--set dev|heldout|all] [--only ids] [--name tag]');
const set = flag('--set', 'dev');
const only = flag('--only', '')?.split(',').filter(Boolean) ?? [];
const name = flag('--name', `${set}_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}`);
const headed = argv.includes('--headed');
// Clips are trimmed of edge-tts's own silence (about 0.2 s before and 0.85 to 1.0 s after the words), so a case's
// pauseMs is the true pause and the clip ends when the words end. --untrimmed replays runs before 5 Dec evening.
const untrimmed = argv.includes('--untrimmed');

const spec = JSON.parse(readFileSync(join(here, 'call_cases.json'), 'utf8'));
const cases = spec.cases.filter((c) => (set === 'all' || c.set === set) && (!only.length || only.includes(c.id)));
const audioDir = join(here, 'call_audio');
mkdirSync(audioDir, { recursive: true });
mkdirSync(join(here, 'reports', 'call_shots'), { recursive: true });

/**
 * edge-tts audio for one turn (cached): a list of clips, one per part. A turn written "First sentence. | Second?"
 * is spoken as two clips with a pause of c.pauseMs (default 1500 ms) between them, like a person stopping to think.
 * Each clip is trimmed to its words (see untrimmed), so that pause is the true silence between them.
 */
function clip(c, i) {
  const voice = c.voice ?? spec.voices[c.set][c.lang];
  const parts = c.turns[i].split('|').map((s) => s.trim()).filter(Boolean);
  const clips = parts.map((text, j) => {
    const file = join(audioDir, `${c.id}_${i}${parts.length > 1 ? '_' + j : ''}.mp3`);
    if (!existsSync(file)) {
      const py = 'import asyncio,sys,edge_tts\nasyncio.run(edge_tts.Communicate(sys.argv[1], sys.argv[2], rate="-5%").save(sys.argv[3]))';
      const r = spawnSync('python', ['-c', py, text, voice, file], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error('edge-tts failed: ' + r.stderr);
    }
    if (untrimmed) return readFileSync(file).toString('base64');
    const cut = file.replace(/\.mp3$/, '.trim.wav');
    if (!existsSync(cut)) {
      const strip = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03';
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-af', `${strip},areverse,${strip},areverse`, '-ac', '1', cut], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error('ffmpeg trim failed: ' + r.stderr);
    }
    return readFileSync(cut).toString('base64');
  });
  return { clips, gapMs: c.pauseMs ?? 1500 };
}

function findChrome() {
  const b = join(homedir(), 'AppData', 'Local', 'ms-playwright');
  for (const d of readdirSync(b).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse())
    for (const sub of ['chrome-win64', 'chrome-win']) if (existsSync(join(b, d, sub, 'chrome.exe'))) return join(b, d, sub, 'chrome.exe');
  throw new Error('no Chromium');
}

const FAKE_MIC = () => {
  const ctx = new AudioContext();
  const dest = ctx.createMediaStreamDestination();
  // a whisper of noise, like a real room: the app's meters learn a floor from it
  const noise = ctx.createBufferSource();
  const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.002;
  noise.buffer = nb;
  noise.loop = true;
  noise.connect(dest);
  noise.start();
  window.__turantListen = []; // end-of-turn timing marks from the app (useListen), for the latency profile
  // main-thread tasks over 200 ms (in-page Whisper, model loads): time the page could not run its timers or meter
  window.__longTasks = [];
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.duration > 200 && window.__longTasks.push({ t: e.startTime, d: e.duration }))).observe({ type: 'longtask', buffered: true });
  } catch {
    /* no longtask support */
  }
  window.__fakeMic = {
    /** Plays the clips one after another with gapMs of room noise between; resolves when the last one ends. */
    async play({ clips, gapMs }) {
      await ctx.resume();
      let end = 0;
      for (let k = 0; k < clips.length; k++) {
        if (k) await new Promise((ok) => setTimeout(ok, gapMs));
        const bytes = Uint8Array.from(atob(clips[k]), (ch) => ch.charCodeAt(0));
        const buf = await ctx.decodeAudioData(bytes.buffer);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(dest);
        src.start();
        end = await new Promise((ok) => (src.onended = () => ok(performance.now())));
      }
      return end;
    },
  };
  navigator.mediaDevices.getUserMedia = async (c) => {
    if (c && c.audio) {
      await ctx.resume();
      return new MediaStream(dest.stream.getAudioTracks().map((t) => t.clone()));
    }
    throw new DOMException('no camera', 'NotFoundError');
  };
};

// Preflight: the brain must be reachable the way the site reaches it (the PUBLIC Funnel route, which vanished once on
// 5 Dec), and the site under test must report it available. Otherwise every case would fail for a reason that is not
// the app's, and a held-out set would be spent on it.
{
  const funnel = await fetch('https://ztytzy.tail90da1b.ts.net:8443/health', { signal: AbortSignal.timeout(15_000) }).then((r) => r.status, (e) => String(e.cause ?? e));
  const first = await fetch(base, { redirect: 'manual', signal: AbortSignal.timeout(15_000) });
  const cookie = (first.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  const site = await fetch(new URL(base).origin + '/api/chat', { headers: { cookie }, signal: AbortSignal.timeout(15_000) }).then((r) => r.json(), (e) => ({ error: String(e) }));
  console.log(`preflight: public brain route ${funnel}, site /api/chat ${JSON.stringify(site)}`);
  if (funnel !== 200 || site.available !== true) {
    console.error('preflight failed: the brain is not reachable through the public route. Not running.');
    process.exit(2);
  }
}

const profile = join(here, '..', 'harness', '.call_profile'); // keeps the in-page Whisper model between runs
const ctx = await chromium.launchPersistentContext(profile, {
  executablePath: findChrome(),
  headless: !headed,
  args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'],
  viewport: { width: 420, height: 900 },
  permissions: ['microphone'],
});
await ctx.addInitScript(FAKE_MIC);

// exp/alt-origin: --alt <host> makes the app send its 12 s retry to that host (?alt=). A preview's other host has no
// share cookie, so its requests carry Vercel's automation-bypass header (env VERCEL_AUTOMATION_BYPASS_SECRET, never
// logged or written to a report). --force-stall holds every first request to the page's own /api/call unanswered (a
// dead connection), so the retry path runs on every turn.
const altHost = flag('--alt', '');
const forceStall = argv.includes('--force-stall');
if (altHost) {
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? '';
  if (!bypass) throw new Error('--alt needs VERCEL_AUTOMATION_BYPASS_SECRET in the environment');
  await ctx.route(`https://${altHost}/api/call**`, (r) => r.continue({ headers: { ...r.request().headers(), 'x-vercel-protection-bypass': bypass } }));
}
if (forceStall) await ctx.route(`${new URL(base).origin}/api/call`, () => undefined);

const listening = (page) => page.waitForSelector('[data-testid="call-mic"][data-state="listening"]', { timeout: 60000 });
const turnsOf = (page) => page.evaluate(() => window.__turantCall?.turns ?? []);

async function runCase(c) {
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.text().slice(0, 200)));
  await page.goto(base, { waitUntil: 'domcontentloaded' }); // a share link sets its cookie here
  await page.evaluate((lang) => {
    localStorage.clear();
    localStorage.setItem('turant.lang', lang);
  }, c.lang);
  const u = new URL(base);
  u.search = '?mode=call&speech=whisper' + (altHost ? `&alt=${altHost}` : '');
  await page.goto(u.href, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="call"]', { timeout: 30000 });
  await page.click('[data-testid="call-mic"]');
  const result = { id: c.id, set: c.set, lang: c.lang, turns: [], pass: {}, ok: false };
  try {
    // marks: the app's end-of-turn steps and long main-thread tasks; at = ms after the clip (the speech) ended, ms = the
    // quiet time so far (read-start, turn-end) or the task length (long-task). answerAudioMs: the answer's own first audio
    const record = (t, i, clipEnd, marks = []) => ({ said: c.turns[i].replace(/\s*\|\s*/g, ' '), heard: t.said, asrMs: Math.round(t.at - clipEnd), firstWordMs: t.firstWordMs, answerAudioMs: t.answerAudioMs ?? null, firstAnswerMs: t.firstAnswerMs, acked: t.acked, totalMs: t.totalMs, tools: t.usedTools, reply: t.reply, marks: marks.map((m) => ({ ev: m.ev, at: Math.round(m.t - clipEnd), ...(m.ms != null ? { ms: Math.round(m.ms) } : {}) })) });
    const takeMarks = () => page.evaluate(() => [...(window.__turantListen ?? []).splice(0), ...(window.__longTasks ?? []).splice(0).map((x) => ({ ev: 'long-task', t: x.t, ms: x.d }))]);
    for (let i = 0; i < c.turns.length; i++) {
      const b64 = clip(c, i);
      const bargeNext = c.bargeIn && i === c.turns.length - 2;
      await listening(page);
      const before = (await turnsOf(page)).length;
      const clipEnd = await page.evaluate((b) => window.__fakeMic.play(b), b64);
      if (bargeNext) {
        // talk over Turant 1.5 s into its answer to this turn
        await page.waitForSelector('[data-testid="call-mic"][data-state="speaking"]', { timeout: 60000 });
        await page.waitForFunction((n) => (window.__turantCall?.turns[n]?.firstWordMs ?? null) !== null, before, { timeout: 60000 });
        await page.waitForTimeout(1500);
        const b2 = clip(c, i + 1);
        const end2 = await page.evaluate((b) => window.__fakeMic.play(b), b2);
        await page.waitForFunction((n) => (window.__turantCall?.turns.length ?? 0) > n + 1 && window.__turantCall.turns[n + 1].totalMs != null, before, { timeout: 120000 });
        await listening(page).catch(() => undefined);
        const ts = await turnsOf(page);
        result.turns.push(record(ts[before], i, clipEnd), record(ts[before + 1], i + 1, end2));
        break;
      }
      // the turn is done when its reply has finished streaming and Turant has finished speaking (listening again)
      await page.waitForFunction((n) => (window.__turantCall?.turns.length ?? 0) > n && window.__turantCall.turns[n].totalMs != null, before, { timeout: 120000 });
      await listening(page).catch(() => undefined);
      result.turns.push(record((await turnsOf(page))[before], i, clipEnd, await takeMarks()));
    }
  } catch (e) {
    result.error = String(e.message ?? e).slice(0, 200);
  }
  const last = result.turns.at(-1);
  const ex = c.expect;
  const fields = await page.$$eval('[data-testid^="card-"]', (els) => els.map((e) => e.getAttribute('data-testid').slice(5)));
  const cards = await page.$$eval('[data-testid="call-card"]', (els) => els.length);
  const sources = await page.$$eval('[data-testid="call-sources"]', (els) => els.map((e) => e.textContent));
  result.fields = fields;
  result.sources = sources;
  result.cards = cards;
  result.logs = logs.filter((l) => l.includes('barge-in'));
  const sc = score(c, result);
  result.outcome = sc.outcome;
  result.pass = sc.checks;
  result.ok = sc.outcome === 'correct';
  result.shot = `call_shots/${name}_${c.id}.png`;
  await page.screenshot({ path: join(here, 'reports', result.shot), fullPage: true });
  result.log = logs.filter((l) => l.includes('[turant')).slice(-12);
  result.retries = logs.filter((l) => l.includes('sending again')).length;
  result.altRequests = logs.filter((l) => /request \w+ via https/.test(l)).length;
  await page.close();
  return result;
}

const results = [];
for (const c of cases) {
  const r = await runCase(c);
  results.push(r);
  const l = r.turns.at(-1);
  console.log(`${r.outcome.toUpperCase().padEnd(7)} ${c.id.padEnd(12)} asr ${l?.asrMs ?? '-'}ms  first word ${l?.firstWordMs ?? '-'}ms${l?.acked ? ' (ack)' : ''}  answer text ${l?.firstAnswerMs ?? '-'}ms  tools ${JSON.stringify(l?.tools ?? [])}  ${Object.entries(r.pass).filter(([, v]) => !v).map(([k]) => '!' + k).join(' ')} ${r.error ?? ''}`);
  if (l) console.log(`     heard: ${l.heard}\n     reply: ${(l.reply ?? '').slice(0, 160)}`);
  if (r.retries) console.log(`     retries ${r.retries} (to the other origin: ${r.altRequests}); per turn: ${r.turns.map((t) => t.firstAnswerMs).join(', ')} ms to first answer text`);
}
await ctx.close();

const med = (xs) => {
  const s = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
};
const lastTurns = results.map((r) => r.turns.at(-1)).filter(Boolean);
const summary = {
  name,
  set,
  url: base.replace(/_vercel_share=[^&]+/, '_vercel_share=…'),
  cases: results.length,
  passed: results.filter((r) => r.ok).length,
  outcomes: tally(results),
  toolAccuracy: `${results.filter((r) => r.pass.tool).length}/${results.length}`,
  medianFirstWordMs: med(lastTurns.map((t) => t.firstWordMs)),
  medianFirstWordNoToolMs: med(results.filter((r) => !['web_search', 'deep_research', 'bank_helpline'].some((x) => r.turns.at(-1)?.tools?.includes(x))).map((r) => r.turns.at(-1)?.firstWordMs)),
  medianFirstAnswerTextMs: med(lastTurns.map((t) => t.firstAnswerMs)),
  medianAsrMs: med(lastTurns.map((t) => t.asrMs)),
};
writeFileSync(join(here, 'reports', `call_${name}.json`), JSON.stringify({ summary, results }, null, 2));
const md = [
  `# Voice-call eval ${name}`,
  '',
  `correct ${summary.outcomes.correct} · honest-degrade ${summary.outcomes.degrade} · wrong ${summary.outcomes.wrong} (of ${summary.cases}) · tool choice ${summary.toolAccuracy} · median first audible word ${summary.medianFirstWordMs} ms (no lookup: ${summary.medianFirstWordNoToolMs} ms; may be the short 'Okay.') · median first answer text ${summary.medianFirstAnswerTextMs} ms · median speech recognition ${summary.medianAsrMs} ms`,
  '',
  '| case | outcome | heard | tools | first word | failed checks |',
  '|---|---|---|---|---|---|',
  ...results.map((r) => {
    const l = r.turns.at(-1);
    return `| ${r.id} | ${r.outcome} | ${(l?.heard ?? '').replace(/\|/g, '/').slice(0, 70)} | ${(l?.tools ?? []).join(', ')} | ${l?.firstWordMs ?? '-'} ms | ${Object.entries(r.pass).filter(([, v]) => !v).map(([k]) => k).join(', ')}${r.error ? ' error: ' + r.error.slice(0, 60) : ''} |`;
  }),
];
writeFileSync(join(here, 'reports', `call_${name}.md`), md.join('\n') + '\n');
console.log('\n' + md.slice(2, 3).join(''));
