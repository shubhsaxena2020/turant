import test from 'node:test';
import assert from 'node:assert/strict';
import { kaggleUrl, localSttReady, sttPrompt, transcribeRemote } from './stt.mjs';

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

test('a repeated Whisper prompt tail triggers one retry without prompt words', async (t) => {
  const loop = 'Bank of Baroda, PhonePe, Paytm, '.repeat(8);
  const prompts = [];
  const question = 'Which bank?';
  process.env.TURANT_STT_PROMPT = '1'; // the retry only applies when a prompt is on (off by default)
  t.after(() => { delete process.env.TURANT_STT_PROMPT; });
  await localSttReady({ now: Date.now() + 25_000, fetchFn: async () => ({ ok: true }) });
  const out = await transcribeRemote(Buffer.from('audio'), { lang: 'hi', question }, { env, fetchFn: async url => {
    prompts.push(new URL(url).searchParams.get('prompt'));
    return { ok: true, json: async () => ({ text: prompts.length === 1 ? loop : 'मुझे नहीं नहीं पता।' }) };
  } });
  assert.equal(out.text, 'मुझे नहीं नहीं पता।');
  assert.deepEqual(prompts, [sttPrompt(question), '']);
});

test('an opening from an English UI can contain Hindi and has no domain prompt', async () => {
  let params;
  const out = await transcribeRemote(Buffer.from('audio'), { lang: 'en' }, { env, fetchFn: async url => {
    params = new URL(url).searchParams;
    return { ok: true, json: async () => ({ text: 'मेरे खाते से पैसे कट गए।' }) };
  } });
  assert.equal(params.get('lang'), 'auto');
  assert.equal(params.get('prompt'), '');
  assert.equal(out?.text, 'मेरे खाते से पैसे कट गए।');
});

test('Urdu-script output from auto detection is re-read as Hindi', async () => {
  const langs = [];
  await localSttReady({ now: Date.now() + 50_000, fetchFn: async () => ({ ok: true }) });
  const out = await transcribeRemote(Buffer.from('audio'), { lang: 'en' }, { env, fetchFn: async url => {
    langs.push(new URL(url).searchParams.get('lang'));
    return { ok: true, json: async () => ({ text: langs.length === 1 ? 'چار ہزار روپے گئے' : 'चार हज़ार रुपये गए' }) };
  } });
  assert.deepEqual(langs, ['auto', 'hi']);
  assert.equal(out.text, 'चार हज़ार रुपये गए');
});

test('the local GPU receives the ordered mask, including a single regional language', async () => {
  await localSttReady({ now: Date.now() + 75_000, fetchFn: async () => ({ ok: true }) });
  for (const [langs, mode] of [['hi,en', 'auto'], ['ta', 'ta']]) {
    const calls = [];
    const result = await transcribeRemote(Buffer.from('audio'), { lang: 'hi-IN', langs }, { env, fetchFn: async url => {
      const q = new URL(url).searchParams;
      calls.push([q.get('lang'), q.get('langs')]);
      return Response.json({ text: 'ok' });
    } });
    assert.equal(result.text, 'ok');
    assert.deepEqual(calls, [[mode, langs]]);
  }
  await assert.rejects(transcribeRemote(Buffer.from('audio'), { langs: 'es' }, { env }), /invalid speech languages/);
});

test('backup GPU retries outside the pair, but keeps an in-set transcript', async () => {
  await localSttReady({ now: Date.now() + 100_000, fetchFn: async () => ({ ok: false }) });
  for (const [detected, firstText, expected] of [['es', 'euros', ['auto', 'en']], ['ur', 'روپے', ['auto', 'hi']], ['hi', 'रुपये', ['auto']]]) {
    const calls = [];
    const result = await transcribeRemote(Buffer.from('audio'), { langs: 'en,hi' }, { env, fetchFn: async url => {
      if (url.startsWith('https://ntfy.sh/')) return ntfy(['https://gpu-box.trycloudflare.com']);
      calls.push(new URL(url).searchParams.get('lang'));
      return Response.json({ lang: calls.length === 1 ? detected : calls[1], text: calls.length === 1 ? firstText : 'forced' });
    } });
    assert.deepEqual(calls, expected);
    assert.equal(result.text, expected.length === 2 ? 'forced' : firstText);
  }
});
