import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTts, DEFAULT_VOICE_ID, MAX_TEXT } from './voice.mjs';

const KEY = 'sk_test_' + 'z'.repeat(24);
const mp3 = Buffer.alloc(900, 7);
const ok = () => ({ ok: true, status: 200, arrayBuffer: async () => mp3.buffer.slice(mp3.byteOffset, mp3.byteOffset + mp3.length) });
const dir = async () => (await mkdtemp(join(tmpdir(), 'tts-'))) + '/';
const settle = () => new Promise((r) => setTimeout(r, 60));

test('synthesizes with the default voice and flash model, then serves the repeat from disk', async () => {
  const calls = [];
  const tts = createTts({ env: { ELEVENLABS_API_KEY: KEY }, cacheDir: await dir(), fetchFn: async (url, init) => { calls.push({ url, init }); return ok(); } });
  const first = await tts.speak('Hello there');
  assert.equal(first.status, 200);
  assert.equal(first.audio.length, 900);
  assert.match(calls[0].url, new RegExp(`/text-to-speech/${DEFAULT_VOICE_ID}\\?output_format=mp3_44100_64`));
  assert.equal(JSON.parse(calls[0].init.body).model_id, 'eleven_flash_v2_5');
  await settle();
  const again = await tts.speak('Hello   there');
  assert.equal(again.status, 200);
  assert.equal(calls.length, 1);
});

test('ELEVENLABS_VOICE_ID overrides the default', async () => {
  let url = '';
  const tts = createTts({ env: { ELEVENLABS_API_KEY: KEY, ELEVENLABS_VOICE_ID: 'custom123' }, cacheDir: await dir(), fetchFn: async (u) => { url = u; return ok(); } });
  await tts.speak('Hi');
  assert.match(url, /text-to-speech\/custom123\?/);
});

test('caps the text before any request', async () => {
  let called = false;
  const tts = createTts({ env: { ELEVENLABS_API_KEY: KEY }, cacheDir: await dir(), fetchFn: async () => { called = true; return ok(); } });
  assert.equal((await tts.speak('a'.repeat(MAX_TEXT + 1))).status, 413);
  assert.equal((await tts.speak('   ')).status, 400);
  assert.equal(called, false);
});

test('no key: unavailable without a network call', async () => {
  let called = false;
  const tts = createTts({ env: {}, cacheDir: await dir(), fetchFn: async () => { called = true; return ok(); } });
  assert.equal((await tts.speak('Hi')).status, 503);
  assert.equal(called, false);
});

test('hourly character budget answers 429, cached lines stay free, and the window slides', async () => {
  let t = 1_000_000;
  let calls = 0;
  const cacheDir = await dir();
  const tts = createTts({ env: { ELEVENLABS_API_KEY: KEY }, cacheDir, now: () => t, fetchFn: async () => { calls++; return ok(); } });
  const line = (n) => String(n).padStart(500, 'x');
  for (let i = 0; i < 6; i++) assert.equal((await tts.speak(line(i))).status, 200);
  assert.equal((await tts.speak(line(99))).status, 429);
  assert.equal(calls, 6);
  await settle();
  assert.equal((await tts.speak(line(0))).status, 200); // cache hit costs nothing
  assert.equal(calls, 6);
  t += 61 * 60_000;
  assert.equal((await tts.speak(line(99))).status, 200);
});

test('upstream rate limit passes as 429, other failures as 502, a timeout as 504', async () => {
  const run = async (fetchFn) => createTts({ env: { ELEVENLABS_API_KEY: KEY }, cacheDir: await dir(), fetchFn }).speak('Hi');
  assert.equal((await run(async () => ({ ok: false, status: 429 }))).status, 429);
  assert.equal((await run(async () => ({ ok: false, status: 401 }))).status, 502);
  assert.equal((await run(async () => { throw new DOMException('timed out', 'TimeoutError'); })).status, 504);
  assert.equal((await run(async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(10) }))).status, 502);
});

test('errors never carry the key or the upstream body', async () => {
  const out = await createTts({
    env: { ELEVENLABS_API_KEY: KEY }, cacheDir: await dir(),
    fetchFn: async () => { throw new Error(`boom ${KEY} secret text`); },
  }).speak('private sentence');
  assert.equal(out.audio, undefined);
  assert.doesNotMatch(JSON.stringify(out), new RegExp(KEY + '|private|boom'));
});
