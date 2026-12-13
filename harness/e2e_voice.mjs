// Real Chrome (file-backed mic) or Playwright WebKit (Web Audio stream with a real MediaRecorder).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { constants, setPriority } from 'node:os';
import { waitForVoiceCpu } from './voice_cpu.mjs';
import { measureAnswerStages } from './voice_speed_browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(process.env.TURANT_PLAYWRIGHT_DIR
  ? resolve(process.env.TURANT_PLAYWRIGHT_DIR, 'package.json') : resolve(here, '.voice-e2e/package.json'));
const { chromium, webkit, devices } = require('playwright');
const { values: opts } = parseArgs({ options: {
  url: { type: 'string', default: 'http://localhost:4400' },
  manifest: { type: 'string', default: resolve(here, '.voice-e2e/audio/manifest.json') },
  only: { type: 'string', default: 'fraud-01__clean,fraud-03__far' },
  device: { type: 'string', default: 'desktop,pixel' },
  out: { type: 'string', default: resolve(here, '.voice-e2e/browser.json') },
  fault: { type: 'string', default: 'none' },
  speech: { type: 'string' }, timeout: { type: 'string', default: '35000' },
  'stt-upload-kbps': { type: 'string' },
  'observe-audio-ms': { type: 'string' },
  'wait-for-cpu': { type: 'boolean' },
  'speed-trace': { type: 'boolean' },
  'replay-stt': { type: 'string' },
  'follow-up': { type: 'string' },
  language: { type: 'string' },
  headed: { type: 'boolean' },
} });

const fixtures = JSON.parse(readFileSync(opts.manifest, 'utf8'));
const wanted = opts.only.split(',');
const clips = wanted.includes('all') ? fixtures : wanted.map(id => {
  const c = fixtures.find(f => f.id === id);
  if (!c) throw new Error(`Unknown fixture ${id}`);
  return c;
});
const targets = opts.device.split(',');
const followUp = opts['follow-up'] && fixtures.find(f => f.id === opts['follow-up']);
if (opts['follow-up'] && (!followUp || !opts['speed-trace'] || opts.fault !== 'none' || opts['replay-stt'] ||
  !['localhost', '127.0.0.1'].includes(new URL(opts.url).hostname))) throw new Error('Choose a known follow-up WAV on an isolated speed trace');
// Reuse a recorded *raw* recognition only when isolating post-transcript
// changes. A repaired bubble or the fixture reference would conceal ASR errors.
const replay = opts['replay-stt'] && JSON.parse(readFileSync(opts['replay-stt'], 'utf8'));
if (replay && (!opts['speed-trace'] || !['localhost', '127.0.0.1'].includes(new URL(opts.url).hostname) || opts.fault !== 'none'))
  throw new Error('Recorded STT replays require a loopback speed trace without fault injection');
if (targets.some(t => !['desktop', 'pixel', 'webkit'].includes(t))) throw new Error('Unknown device');
if (!['none', 'stt-down', 'stt-stall', 'brain-down', 'brain-drop', 'tunnel-down', 'tts-stall'].includes(opts.fault)) throw new Error('Unknown fault');
if (opts.fault === 'tts-stall' && !['localhost', '127.0.0.1'].includes(new URL(opts.url).hostname)) throw new Error('Inject speech stalls only on loopback');
if (new URL(opts.url).hostname === 'turant-app.vercel.app' && (clips.length * targets.length > 4 || opts.fault !== 'none')) {
  throw new Error('Keep shared production testing to at most four normal calls per invocation');
}

function instrument({ base64 }) {
  const state = window.__voiceHarness = { mic: [], transcript: [], audio: [], status: [], fetches: [], recorders: [] };
  window.__turantListen = [];
  window.__turantCall = { turns: [] };
  window.addEventListener('turant-voice-start', event => state.audio.push({ t: performance.now(), text: event.detail }));
  if (window.MediaRecorder) {
    const start = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function (...args) {
      start.apply(this, args);
      const entry = { mime: this.mimeType, t: performance.now() };
      state.recorders.push(entry);
      this.addEventListener('dataavailable', ({ data }) => { entry.mime = data.type || this.mimeType; }, { once: true });
    };
  }
  const fetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (!/\/(?:api|v1)\/(?:chat|health|call|stt)$/.test(url.pathname) && !/\.(?:onnx|json)$/.test(url.pathname)) return fetch(input, init);
    const entry = { path: url.pathname, start: performance.now(),
      ...(url.pathname.endsWith('/stt') && init?.body instanceof Blob ? { uploadBytes: init.body.size,
        ...(init.body.type === 'audio/wav' && { wavMs: Math.round((init.body.size - 44) / 32) }) } : {}) };
    state.fetches.push(entry);
    try {
      const response = await fetch(input, init);
      entry.status = response.status;
      return response;
    } catch (e) {
      entry.error = e.name;
      throw e;
    } finally {
      entry.end = performance.now();
    }
  };
  const gum = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
  const Ctx = window.AudioContext || window.webkitAudioContext;
  state.capabilities = { realMic: !!gum, recorder: !!window.MediaRecorder, audioContext: !!Ctx,
    streamDestination: !!Ctx?.prototype.createMediaStreamDestination };
  if (base64 && !navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} });
  let stubContext;
  if (base64 && Ctx) window.addEventListener('pointerdown', () => {
    stubContext = new Ctx();
    void stubContext.resume();
  }, { once: true, capture: true });
  if (gum || base64) navigator.mediaDevices.getUserMedia = async (constraints) => {
    if (!constraints.audio) {
      if (gum) return gum(constraints);
      throw new DOMException('No stubbed camera', 'NotFoundError');
    }
    // Listening state commits after the recorder requests the mic. Phone monitors also
    // reopen for each answer, and must stay silent throughout a fixture playback test.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (!document.querySelector('[data-testid="call-mic"][data-state="listening"]')) {
      const ctx = new Ctx();
      const stream = ctx.createMediaStreamDestination().stream;
      window.addEventListener('pagehide', () => { void ctx.close(); }, { once: true });
      return stream;
    }
    if (!base64) {
      const stream = await gum(constraints);
      state.mic.push(performance.now());
      return stream;
    }
    const ctx = stubContext ?? new Ctx();
    stubContext = undefined;
    await ctx.resume();
    const recording = Array.isArray(base64) ? base64[state.mic.length] : base64;
    if (!recording) {
      const silent = ctx.createMediaStreamDestination();
      window.addEventListener('pagehide', () => { void ctx.close(); }, { once: true });
      return silent.stream;
    }
    const bytes = Uint8Array.from(atob(recording), char => char.charCodeAt(0));
    const source = ctx.createBufferSource();
    source.buffer = await ctx.decodeAudioData(bytes.buffer);
    const destination = ctx.createMediaStreamDestination();
    source.connect(destination);
    const at = ctx.currentTime + 0.05;
    source.start(at);
    state.mic.push(performance.now() + 50);
    source.onended = () => { void ctx.close(); };
    return destination.stream;
  };
  new MutationObserver(() => {
    const now = performance.now();
    const mic = document.querySelector('[data-testid="call-mic"]');
    const status = mic?.getAttribute('data-state') ?? document.querySelector('[data-stage]')?.getAttribute('data-stage');
    if (status && state.status.at(-1)?.status !== status) state.status.push({ t: now, status });
    const transcript = Array.from(document.querySelectorAll('[data-testid="call-you"] > p:nth-child(2)'), p => p.textContent.trim());
    if (transcript.join('\n') !== state.transcript.at(-1)?.text.join('\n') && transcript.length) state.transcript.push({ t: now, text: transcript });
  }).observe(document, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-state', 'data-stage'] });
}

const genericDevice = { viewport: { width: 1280, height: 800 } };
const normalize = value => String(value).toLowerCase().replace(/[^\p{L}\p{M}\d]+/gu, '');

async function openGuidedReview(page) {
  const review = page.getByTestId('row-amount');
  const choice = page.locator('[data-testid="confirm-yes"], [data-testid="skip"], [data-testid="to-check"]').first();
  for (let i = 0; i < 10 && !await review.isVisible(); i++) {
    await choice.or(review).first().waitFor({ timeout: 5000 });
    if (!await review.isVisible()) await choice.click();
  }
  await review.waitFor({ timeout: 5000 });
}

async function run(fixture, device) {
  const file = resolve(dirname(opts.manifest), fixture.file);
  const ios = device === 'webkit';
  const browser = ios ? await webkit.launch({ headless: !opts.headed }) : await chromium.launch({
    channel: 'chrome', headless: !opts.headed,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${file}%noloop`],
  });
  const row = { id: fixture.id, device, url: opts.url, fault: opts.fault, language: opts.language ?? fixture.lang,
    reference: fixture.text, expectedFields: fixture.fields, requests: [], errors: [] };
  try {
    const context = await browser.newContext({ ...(device === 'pixel' ? devices['Pixel 7'] : ios ? devices['iPhone 13'] : genericDevice),
      ...(opts.fault !== 'none' ? { serviceWorkers: 'block' } : {}), ...(ios ? {} : { permissions: ['microphone'] }) });
    await context.addInitScript((lang) => localStorage.setItem('turant.lang', lang), row.language);
    const streams = followUp ? [file, resolve(dirname(opts.manifest), followUp.file)].map(wav => readFileSync(wav).toString('base64'))
      : ios ? readFileSync(file).toString('base64') : null;
    await context.addInitScript(instrument, { base64: streams, desktop: device === 'desktop' });
    if (opts['speed-trace']) {
      if (!['localhost', '127.0.0.1'].includes(new URL(opts.url).hostname)) throw new Error('Speed traces require a local app');
      await context.addInitScript(measureAnswerStages);
    }
    if (opts.fault !== 'none') await context.route(/\/(?:api|v1)\/(?:chat|health|call|stt)(?:\?|$)/, async route => {
      const url = new URL(route.request().url());
      const fault = opts.fault;
      const stt = url.pathname.endsWith('/stt');
      if (fault === 'stt-stall' && stt) return; // leave this request pending until the app's own deadline
      const call = url.pathname.endsWith('/call');
      if (fault === 'brain-down' || (fault === 'brain-drop' && call) ||
          (fault === 'tunnel-down' && url.pathname.startsWith('/api/')) || (fault === 'stt-down' && stt)) {
        return route.fulfill({ status: 503, json: { offline: true }, headers: { 'access-control-allow-origin': new URL(opts.url).origin } });
      }
      return route.continue();
    });
    const page = await context.newPage();
    if (replay) {
      const saved = replay.find(r => r.id === fixture.id && r.device === device);
      const uploads = saved?.requests.filter(r => /\/stt$/.test(r.path) && r.status === 200);
      if (uploads?.length !== 1 || !uploads[0].text) throw new Error('Need one recorded STT response for ' + fixture.id);
      row.replayedStt = true;
      await page.route(/\/(?:api|v1)\/stt(?:\?|$)/, route =>
        route.fulfill({ json: { text: uploads[0].text, ms: 0 }, headers: { 'access-control-allow-origin': new URL(opts.url).origin } }));
    }
    if (opts.fault === 'tts-stall') await page.route('**/api/tts?**', async route => {
      if (await page.evaluate(() => !!window.__voiceHarness?.transcript.length)) return;
      await route.continue();
    });
    if (opts['stt-upload-kbps']) {
      const kbps = Number(opts['stt-upload-kbps']);
      if (ios || !['127.0.0.1', 'localhost'].includes(new URL(opts.url).hostname) || !Number.isFinite(kbps) || kbps <= 0)
        throw new Error('STT uplink emulation requires local Chromium and a positive rate');
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.emulateNetworkConditionsByRule', { offline: false, matchedNetworkConditions: [
        { urlPattern: new URL('/api/stt*', opts.url).href, latency: 0, downloadThroughput: -1, uploadThroughput: kbps * 125 },
      ] });
      row.sttUploadKbps = kbps;
    }
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) row.errors.push(`${message.type()}: ${message.text().slice(0, 300)}`);
      if (message.text().startsWith('[turant] meter peak')) (row.meters ??= []).push(message.text());
    });
    page.on('pageerror', error => row.errors.push(error.message));
    const endpoints = /\/(?:api|v1)\/(?:chat|health|stt|call|tts)(?:\?|$)/;
    page.on('request', req => {
      if (endpoints.test(req.url())) row.requests.push({ method: req.method(), path: new URL(req.url()).pathname });
    });
    page.on('response', async response => {
      if (!endpoints.test(response.url())) return;
      const path = new URL(response.url()).pathname;
      const entry = { path, status: response.status() };
      row.requests.push(entry);
      if (response.headers()['content-type']?.includes('application/json') && /\/(?:chat|health|stt)$/.test(path)) {
        const body = await response.json().catch(() => ({}));
        if (typeof body.text === 'string') entry.text = body.text;
        if (typeof body.ms === 'number') entry.modelMs = body.ms;
        if ('available' in body || 'ok' in body) entry.health = { available: body.available ?? body.ok, stt: body.stt === true };
      }
    });
    const url = new URL(opts.url);
    if (url.pathname === '/') url.pathname = '/report';
    url.searchParams.set('mode', 'call');
    if (opts.speech) url.searchParams.set('speech', opts.speech);
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 20000 });
    try {
      if (opts.fault === 'brain-down') {
        await page.locator('[data-stage="talk"] main').first().waitFor({ timeout: 9000 });
        if (!await page.locator('#typed').isVisible()) {
          await page.getByRole('button', { name: 'Type instead', exact: true }).click({ timeout: 6000 });
        }
        await page.locator('#typed').fill('I lost 4500 rupees from my Axis Bank account through PhonePe yesterday at 8 pm.');
        await page.getByTestId('typed-send').click();
        await openGuidedReview(page);
      } else {
        await page.getByTestId('call-mic').click({ timeout: 12000 });
        await page.locator('[data-testid="call-mic"][data-state="listening"]').waitFor({ timeout: 20000 });
        if (fixture.noSpeech) {
          await page.getByText(/Still there\?|Turant could not transcribe that/).waitFor({ timeout: 32000 });
        } else {
          await page.waitForFunction(() => window.__voiceHarness.transcript.length || document.querySelector('.notice')?.textContent.includes('could not transcribe'),
            undefined, { timeout: fixture.speechEndMs + Number(opts.timeout) });
          if (opts.fault === 'brain-drop') {
            await page.locator('[data-stage="talk"]').waitFor({ timeout: 8000 });
            await openGuidedReview(page);
          } else if (await page.evaluate(() => window.__voiceHarness.transcript.length)) {
            await page.waitForFunction(() => window.__turantCall.turns.some(t => t.answerAudioMs != null), undefined, { timeout: 12000 }).catch(() => undefined);
            row.reportAtReply = await page.getByTestId('call-report').textContent({ timeout: 300 }).catch(() => null);
            await page.waitForFunction(() => window.__turantCall.turns[0]?.totalMs != null, undefined, { timeout: 8000 }).catch(() => undefined);
            if (followUp) {
              row.followUp = followUp.id;
              await page.waitForFunction(() => window.__turantCall.turns[1]?.totalMs != null, undefined, { timeout: 120000 });
            }
            if (opts['observe-audio-ms']) await page.waitForTimeout(Number(opts['observe-audio-ms']));
          }
        }
      }
    } catch (error) {
      row.observation = error.message.split('\n')[0];
    }
    Object.assign(row, await page.evaluate(() => ({ ...window.__voiceHarness, turns: window.__turantCall.turns,
      marks: window.__turantListen, stages: window.__answerStages, stage: document.querySelector('[data-stage]')?.getAttribute('data-stage'),
      fields: Object.fromEntries([
        ...Array.from(document.querySelectorAll('[data-testid^="card-"], [data-testid^="row-"][data-filled="true"]'),
          el => [el.getAttribute('data-testid').replace(/^(?:card|row)-/, ''), el.textContent.trim()]),
        ...Array.from(document.querySelectorAll('[data-testid="row-amount"] .text-hero .sr-only'), el => ['amount', el.textContent.trim()]),
      ]),
      notice: document.querySelector('.notice')?.textContent.trim(), ready: document.body.innerText.slice(0, 130),
    })));
    const firstTranscript = row.transcript[0];
    const end = row.mic.length ? row.mic[0] + fixture.speechEndMs : null;
    const turn = row.turns[0];
    row.heard = row.transcript.at(-1)?.text[0] ?? null;
    row.transcriptMs = end != null && firstTranscript ? Math.round(firstTranscript.t - end) : null;
    row.firstReplyAudioMs = end != null && turn?.firstWordMs != null ? Math.round(turn.at + turn.firstWordMs - end) : null;
    row.answerAudioMs = end != null && turn?.answerAudioMs != null ? Math.round(turn.at + turn.answerAudioMs - end) : null;
    const fieldMatch = Object.fromEntries(Object.entries((followUp || fixture).fields).map(([key, expected]) => [key, normalize(row.fields[key === 'app' ? 'paymentApp' : key] ?? '').includes(normalize(expected))]));
    if (followUp) {
      row.followUpExpectedFields = followUp.fields;
      row.followUpFieldMatch = fieldMatch;
      row.followUpHeard = row.transcript.at(-1)?.text[1] ?? null;
    } else row.fieldMatch = fieldMatch;
    return row;
  } finally {
    await browser.close();
  }
}

const results = [];
for (const fixture of clips) for (const device of targets) {
  let startCpu;
  if (opts['speed-trace']) {
    setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
    startCpu = await waitForVoiceCpu(0.70);
    console.log('Starting serial voice trace at CPU %', startCpu);
  } else if (opts['wait-for-cpu'] || opts['stt-upload-kbps']) await waitForVoiceCpu();
  const row = await run(fixture, device).catch(error => ({ id: fixture.id, device, error: error.message }));
  if (startCpu !== undefined) row.startCpu = startCpu;
  results.push(row);
  writeFileSync(opts.out, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ id: row.id, device, heard: row.heard, fields: row.fields, transcriptMs: row.transcriptMs,
    firstReplyAudioMs: row.firstReplyAudioMs, answerAudioMs: row.answerAudioMs, stage: row.stage, error: row.error ?? row.observation }));
}
