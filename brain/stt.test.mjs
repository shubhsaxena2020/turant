import test from 'node:test';
import assert from 'node:assert/strict';
import { kaggleUrl, sttPrompt, transcribeRemote } from './stt.mjs';

const env = { KAGGLE_SPEECH_KEY: 'k'.repeat(32), KAGGLE_SPEECH_TOPIC: 'topic' };
const ntfy = (urls) => ({ ok: true, text: async () => urls.map((u) => JSON.stringify({ message: u })).join('\n') });

test('not configured: no network call, null', async () => {
  let called = false;
  assert.equal(await transcribeRemote(Buffer.from('x'), {}, { env: {}, fetchFn: async () => { called = true; } }), null);
  assert.equal(called, false);
});

test('takes the newest announced tunnel and ignores anything else', async () => {
  const url = await kaggleUrl({ env, force: true, fetchFn: async () => ntfy(['https://old-one.trycloudflare.com', 'ERR: boom', 'https://evil.example.com', 'https://new-one.trycloudflare.com']) });
  assert.equal(url, 'https://new-one.trycloudflare.com');
});

test('sends audio with the key and the context prompt; returns text', async () => {
  const seen = [];
  const fetchFn = async (u, init) => {
    if (String(u).startsWith('https://ntfy.sh/')) return ntfy(['https://gpu-box.trycloudflare.com']);
    seen.push({ u: String(u), key: init.headers['x-key'] });
    return { ok: true, status: 200, json: async () => ({ text: ' ICICI bank tha ' }) };
  };
  const out = await transcribeRemote(Buffer.from('audio'), { lang: 'hi-IN', question: 'Which bank?' }, { env, fetchFn });
  assert.equal(out.text, 'ICICI bank tha');
  assert.match(seen[0].u, /\.trycloudflare\.com\/stt\?lang=hi&prompt=/);
  assert.doesNotMatch(decodeURIComponent(seen[0].u.replace(/\+/g, ' ')), /Which bank\?/); // no prompt by default (it hurt accuracy)
  assert.equal(seen[0].key, env.KAGGLE_SPEECH_KEY);
  assert.equal(sttPrompt('Which bank?'), '');
  assert.ok(sttPrompt('x'.repeat(999), { TURANT_STT_PROMPT: '1' }).length <= 400);
});

test('server down: null so the app falls back', async () => {
  const fetchFn = async (u) => (String(u).startsWith('https://ntfy.sh/') ? ntfy(['https://gpu-box.trycloudflare.com']) : { ok: false, status: 502 });
  assert.equal(await transcribeRemote(Buffer.from('audio'), { lang: 'en' }, { env, fetchFn }), null);
});
