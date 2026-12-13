// Replay identical prepared WAVs through the two apps' real post-recorder paths, serially.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { waitForVoiceCpu } from './voice_cpu.mjs';

const [before, after, manifest, output] = process.argv.slice(2);
for (const url of [before, after]) {
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname) || !new URL(url).port || ['4400', '8791', '8792', '20128'].includes(new URL(url).port))
    throw new Error('Use isolated local site apps');
}
const { chromium } = createRequire(new URL('./.voice-e2e/package.json', import.meta.url))('playwright');
const clips = JSON.parse(readFileSync(manifest, 'utf8')).filter(c => ['human', 'synthetic'].includes(c.source));
const results = existsSync(output) ? JSON.parse(readFileSync(output, 'utf8')) : [];
if (results.some((row, i) => row.id !== clips[i]?.id || row.beforeUrl !== before || row.afterUrl !== after))
  throw new Error('Use a new output for a different corpus or app pair');
await waitForVoiceCpu();
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const pages = [];
  for (const url of [before, after]) {
    const page = await browser.newPage();
    await page.route(/^https:\/\//, route => route.abort());
    await page.route(url + '/voice-tune-check', route => route.fulfill({ contentType: 'text/html', body: '<title>Voice check</title>' }));
    await page.goto(url + '/voice-tune-check');
    await page.evaluate(async () => {
      const { brainResolver } = await import('/src/lib/brainResolver.ts');
      const { transcribe } = await import('/src/lib/whisper.ts');
      const { applyHeard } = await import('/src/lib/conversation.ts');
      const { newReport } = await import('/src/lib/report.ts');
      if (await brainResolver.resolve() !== 'site' || !brainResolver.sttReady()) throw new Error('Isolated site STT unavailable');
      const fetch = window.fetch.bind(window);
      let upload;
      window.fetch = async (url, init) => {
        if (!String(url).startsWith('/api/stt?')) return fetch(url, init);
        const body = init.body;
        const raw = body.type === 'audio/wav' ? body.stream() : body.stream().pipeThrough(new DecompressionStream('gzip'));
        const bytes = await new Response(raw).arrayBuffer();
        const hash = await crypto.subtle.digest('SHA-256', bytes);
        const response = await fetch(url, init);
        upload = { bytes: body.size, status: response.status, wavHash: Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('') };
        return response;
      };
      window.replay = async base64 => {
        upload = null;
        const wav = new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], { type: 'audio/wav' });
        const text = await transcribe(wav, 'en-IN').catch(() => { throw new Error('GPU transcript unavailable; HTTP ' + (upload?.status ?? 'timeout')); });
        if (upload?.status !== 200) throw new Error('GPU transcription failed');
        const report = applyHeard(newReport('en-IN'), text, 'en-IN', 'voice');
        const fields = {};
        for (const k of ['amount', 'bank', 'paymentApp', 'scamType']) fields[k] = report.fields[k]?.value ?? null;
        return { text, fields, ...upload };
      };
    });
    pages.push(page);
  }
  for (const clip of clips.slice(results.length)) {
    const start = Date.now();
    const base64 = readFileSync(resolve(dirname(manifest), clip.file)).toString('base64');
    const row = { id: clip.id, beforeUrl: before, afterUrl: after, reference: clip.text, expected: clip.fields };
    for (const [i, label] of ['before', 'after'].entries()) {
      await waitForVoiceCpu();
      row[label] = await pages[i].evaluate(wav => window.replay(wav), base64);
    }
    results.push(row);
    writeFileSync(output, JSON.stringify(results, null, 2));
    if (results.length % 16 === 0) console.log('Paired clips:', results.length);
    // Each brain accepts 40 STT requests per minute and shares the one GPU.
    await delay(Math.max(0, 1600 - (Date.now() - start)));
  }
} finally { await browser.close(); }
