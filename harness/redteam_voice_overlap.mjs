// Run against the lane app on 5422 with TURANT_PLAYWRIGHT_DIR pointing to the shared fixtures.
// Optional arguments are the opening WAV and the spoken interruption WAV.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const fixtures = process.env.TURANT_PLAYWRIGHT_DIR;
const require = createRequire(resolve(fixtures, 'package.json'));
const { chromium, devices } = require('playwright');
const opening = await readFile(process.argv[2] ?? resolve(fixtures, 'audio/fraud-13__clean.wav'), 'base64');
const overlap = await readFile(process.argv[3] ?? resolve(fixtures, 'audio/fraud-15__clean.wav'), 'base64');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    let clock, microphone;
    document.addEventListener('pointerdown', () => {
      clock = new AudioContext();
      microphone = clock.createMediaStreamDestination();
      void clock.resume();
    }, { once: true, capture: true });
    // A monitor and a recorder may each stop their own capture without ending the audio fixture.
    navigator.mediaDevices.getUserMedia = async () => microphone.stream.clone();
    window.feedSpeech = async encoded => {
      const source = clock.createBufferSource();
      source.buffer = await clock.decodeAudioData(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)).buffer);
      source.connect(microphone);
      source.start();
    };
    window.addEventListener('turant-voice-start', event => {
      if (window.__turantCall?.turns.length && event.detail.trim().split(/\s+/).length >= 6) window.answerStarted = true;
    });
  });
  const page = await ctx.newPage();
  const listening = page.locator('[data-testid="call-mic"][data-state="listening"]');
  await page.goto('http://localhost:5422/report?mode=call&speech=gpu');
  await page.getByTestId('call-mic').click();
  await listening.waitFor();
  await page.evaluate(encoded => window.feedSpeech(encoded), opening);
  await page.waitForFunction(() => window.answerStarted, undefined, { timeout: 90000 });
  assert.equal(await page.getByTestId('call-mic').getAttribute('data-state'), 'speaking');
  await page.evaluate(encoded => window.feedSpeech(encoded), overlap);
  await listening.waitFor({ timeout: 5000 });
  assert.match(await page.getByTestId('call-turant').last().textContent(), /\(interrupted\)/);
  const nextTurn = page.getByTestId('call-you').nth(1);
  await nextTurn.waitFor({ timeout: 60000 });
  assert.ok((await nextTurn.locator('p').last().innerText()).trim());
  await page.getByTestId('call-end').click();
  console.log('Speech interrupted substantive playback and produced a second transcript without a tap.');
} finally {
  await browser.close();
}
