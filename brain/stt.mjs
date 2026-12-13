// Speech-to-text on the Kaggle GPU (faster-whisper large-v3-turbo behind a Cloudflare quick tunnel).
// The tunnel address changes every run, so the Kaggle server posts it to a private ntfy topic and we read it from there.
// KAGGLE_SPEECH_KEY / KAGGLE_SPEECH_TOPIC come from %USERPROFILE%\.turant-kaggle.env (loaded by the start scripts).

import { speechLanguages } from './speechLanguages.mjs';

const DOMAIN_PROMPT =
  'Indian English, Hindi and Hinglish. SBI, HDFC, ICICI, Axis Bank, Kotak, PNB, Bank of Baroda, PhonePe, Google Pay, Paytm, UPI, KYC, OTP, UTR, rupees.';

let cached = { url: '', at: 0 };

export function sttConfigured(env = process.env) {
  return !!(env.KAGGLE_SPEECH_KEY && env.KAGGLE_SPEECH_TOPIC);
}

/** Latest tunnel address the Kaggle server announced (cached for a minute). */
export async function kaggleUrl({ env = process.env, fetchFn = fetch, now = Date.now(), force = false } = {}) {
  if (!force && cached.url && now - cached.at < 60_000) return cached.url;
  const topic = env.KAGGLE_SPEECH_TOPIC;
  if (!topic) return '';
  try {
    const res = await fetchFn(`https://ntfy.sh/${encodeURIComponent(topic)}/json?poll=1&since=6h`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return cached.url;
    let url = '';
    for (const line of (await res.text()).split('\n')) {
      try {
        const msg = JSON.parse(line)?.message ?? '';
        if (/^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/?$/i.test(msg.trim())) url = msg.trim().replace(/\/$/, '');
      } catch {}
    }
    if (url) cached = { url, at: now };
  } catch {}
  return cached.url;
}

/** Context for the recogniser: the domain words plus the question the agent just asked. */
// Measured on 60 real FLEURS clips x 4 conditions (harness/kaggle_stt_bench.py): any initial prompt made Whisper worse
// (English in babble: 35% -> 106% WER, it repeats the prompt into noise). So no prompt by default; domain words are
// fixed after recognition by the normaliser and the repair pass. TURANT_STT_PROMPT=1 turns it back on for experiments.
export function sttPrompt(question = '', env = process.env) {
  if (env.TURANT_STT_PROMPT !== '1') return '';
  const context = String(question).trim().slice(0, 200);
  return context ? `${DOMAIN_PROMPT} ${context}` : '';
}

/** Whisper can loop on prompt vocabulary. A brief spoken repetition is valid. */
function isSttLoop(text) {
  const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  if (words.length < 16) return false;
  for (let width = 1; width <= Math.min(12, Math.floor(words.length / 4)); width++) {
    const length = width * Math.max(4, Math.ceil(16 / width));
    if (words.length < length) continue;
    const tail = words.slice(-length);
    if (tail.every((word, i) => word === tail[i % width])) return true;
  }
  return false;
}

const LOCAL = process.env.TURANT_STT_URL || 'http://127.0.0.1:8792';
let localState = { ok: false, at: 0 };

/** Is the laptop's own speech server (brain/local_stt.py, Arc GPU) answering? Cached for 20 s. */
export async function localSttReady({ fetchFn = fetch, now = Date.now() } = {}) {
  if (now - localState.at < 20_000) return localState.ok;
  let ok = false;
  try { ok = (await fetchFn(`${LOCAL}/health`, { signal: AbortSignal.timeout(1500) })).ok; } catch {}
  localState = { ok, at: now };
  return ok;
}

/**
 * Transcribe one utterance (wav / webm bytes). Resolves to { text, ms } or null when the GPU server is not reachable,
 * so the caller falls back to the in-browser recogniser.
 */
export async function transcribeRemote(audio, { lang = 'en', langs, question = '' } = {}, { env = process.env, fetchFn = fetch } = {}) {
  if (!env.KAGGLE_SPEECH_KEY || !audio?.length) return null;
  // The usual English UI is also used by Hindi and Hinglish speakers.
  const allowed = speechLanguages(langs);
  const l = allowed.length === 1 ? allowed[0] : allowed.length === 2 ? 'auto' : /^hi/i.test(lang) ? 'hi' : 'auto';
  const prompt = sttPrompt(question);
  // 1. this laptop's GPU: no tunnel, no queue
  if (await localSttReady({ fetchFn })) {
    const t0 = Date.now();
    const signal = AbortSignal.timeout(8000);
    const read = async (prompt, lang = l) => {
      const qs = new URLSearchParams({ lang, prompt });
      if (allowed.length) qs.set('langs', allowed.join(','));
      const res = await fetchFn(`${LOCAL}/stt?${qs}`, {
        method: 'POST', headers: { 'x-key': env.KAGGLE_SPEECH_KEY, 'content-type': 'audio/wav' }, body: audio, signal,
      });
      if (!res.ok) throw new Error(String(res.status));
      return String((await res.json())?.text ?? '').trim();
    };
    try {
      let text = await read(prompt);
      if (prompt && isSttLoop(text)) text = await read('').catch(() => '');
      // In noise, language detection can pick Urdu and write Hindi speech in Arabic script, which nothing downstream reads.
      if (!allowed.length && l === 'auto' && /[\u0600-\u06FF]/.test(text)) text = await read(prompt, 'hi').catch(() => text);
      return { text: isSttLoop(text) ? '' : text, ms: Date.now() - t0 };
    } catch {}
    localState = { ok: false, at: Date.now() };
  }
  // 2. the Kaggle GPU, when its session is running
  if (!sttConfigured(env)) return null;
  for (const force of [false, true]) {
    const url = await kaggleUrl({ env, fetchFn, force });
    if (!url) return null;
    const t0 = Date.now();
    try {
      const qs = new URLSearchParams({ lang: l, prompt });
      const request = () => fetchFn(`${url}/stt?${qs}`, {
        method: 'POST',
        headers: { 'x-key': env.KAGGLE_SPEECH_KEY, 'content-type': 'application/octet-stream' },
        body: audio,
        signal: AbortSignal.timeout(7000),
      });
      const res = await request();
      if (res.ok) {
        let out = await res.json();
        // The backup server returns its detected language but has no token mask.
        if (allowed.length === 2 && (!allowed.includes(out.lang) || (allowed.includes('hi') && /[\u0600-\u06ff]/u.test(out.text)))) {
          const hindiCue = /[\u0600-\u06ff\u0900-\u097f]|\b(?:mera|mere|mujhe|rupaye|hai|hain|nahi)\b/iu.test(out.text);
          qs.set('lang', allowed.includes('hi') && hindiCue ? 'hi' : allowed[0]);
          const forced = await request();
          if (!forced.ok) return null;
          out = await forced.json();
        }
        const text = String(out?.text ?? '').trim();
        return text && !isSttLoop(text) ? { text, ms: Date.now() - t0 } : null;
      }
      if (res.status === 401) return null;
    } catch {}
    // the tunnel may have moved: re-read the address once
  }
  return null;
}
