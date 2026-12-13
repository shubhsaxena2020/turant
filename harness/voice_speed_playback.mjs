// Isolate playback after text is available. Run separately from microphone replays.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { constants, setPriority } from 'node:os';
import { resolve } from 'node:path';
import { waitForVoiceCpu } from './voice_cpu.mjs';
import { measureAnswerStages } from './voice_speed_browser.mjs';

const [origin, fault, out] = process.argv.slice(2);
const url = origin && new URL(origin);
if (!url || !out || !['localhost', '127.0.0.1'].includes(url.hostname) || ['4400', '8791', '8792', '20128'].includes(url.port) ||
    !['tts-stall', 'decode-stall', 'context-suspend'].includes(fault)) throw new Error('Expected loopback URL, playback fault and output file');
const require = createRequire(process.env.TURANT_PLAYWRIGHT_DIR ? resolve(process.env.TURANT_PLAYWRIGHT_DIR, 'package.json')
  : new URL('./.voice-e2e/package.json', import.meta.url));
const { chromium } = require('playwright');
setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
const cpu = await waitForVoiceCpu(0.70);
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.addInitScript(measureAnswerStages);
  await page.goto(origin);
  if (fault === 'tts-stall') await page.route('**/api/tts?**', () => {});
  await page.evaluate(async fault => {
    const { SentenceVoice } = await import('/src/lib/call.ts');
    const { neuralVoice } = await import('/src/lib/voice.ts');
    const { voicesFor } = await import('/src/lib/voiceChoice.ts');
    const lang = fault === 'tts-stall' ? 'en-IN' : 'hi-IN';
    const text = fault === 'tts-stall' ? 'Open the transaction in your banking app.' : voicesFor(lang).greeting;
    const queue = new SentenceVoice(lang);
    const run = window.playbackProbe = { text, onsets: [], voices: speechSynthesis.getVoices().map(v => [v.lang, v.localService]) };
    if (fault === 'decode-stall') AudioContext.prototype.decodeAudioData = () => new Promise(() => {});
    if (fault === 'context-suspend') {
      const load = neuralVoice.load.bind(neuralVoice);
      neuralVoice.load = async (...args) => {
        const clip = await load(...args);
        if (clip) await neuralVoice.context().suspend();
        return clip;
      };
    }
    addEventListener('turant-voice-start', event => run.onsets.push({ t: performance.now(), text: event.detail }));
    const button = document.body.appendChild(document.createElement('button'));
    button.textContent = 'Measure speech';
    button.onclick = async () => {
      await neuralVoice.unlock();
      run.start = performance.now();
      queue.add(text);
      await queue.idle();
      run.end = performance.now();
    };
  }, fault);
  await page.getByRole('button', { name: 'Measure speech' }).click();
  await page.waitForFunction(() => window.playbackProbe.end, undefined, { timeout: 20000 }).catch(() => {});
  const sample = await page.evaluate(() => ({ ...window.playbackProbe, stages: window.__answerStages }));
  await writeFile(out, JSON.stringify({ cpu, fault, ...sample }, null, 2));
  console.log(fault, 'CPU %', cpu, 'first start ms', sample.onsets.map(o => Math.round(o.t - sample.start)),
    'queue released', sample.end !== undefined);
} finally {
  await browser.close();
}
