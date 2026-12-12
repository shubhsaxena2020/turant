// Speech-to-text on the Kaggle GPU (faster-whisper large-v3-turbo behind a Cloudflare quick tunnel).
// The tunnel address changes every run, so the Kaggle server posts it to a private ntfy topic and we read it from there.
// KAGGLE_SPEECH_KEY / KAGGLE_SPEECH_TOPIC come from %USERPROFILE%\.turant-kaggle.env (loaded by the start scripts).

const DOMAIN_PROMPT =
  'Cyber fraud helpline call in India. SBI, HDFC, ICICI, Axis Bank, Kotak, PNB, Bank of Baroda, PhonePe, Google Pay, Paytm, UPI, KYC, OTP, 1930, rupees, hazaar, lakh.';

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
  return (DOMAIN_PROMPT + (question ? ' ' + String(question).slice(0, 200) : '')).slice(0, 400);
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
export async function transcribeRemote(audio, { lang = 'en', question = '' } = {}, { env = process.env, fetchFn = fetch } = {}) {
  if (!env.KAGGLE_SPEECH_KEY || !audio?.length) return null;
  const l = /^hi/i.test(lang) ? 'hi' : /^en/i.test(lang) ? 'en' : 'auto';
  // 1. this laptop's GPU: no tunnel, no queue
  if (await localSttReady({ fetchFn })) {
    const t0 = Date.now();
    try {
      const res = await fetchFn(`${LOCAL}/stt?${new URLSearchParams({ lang: l, prompt: sttPrompt(question) })}`, {
        method: 'POST', headers: { 'x-key': env.KAGGLE_SPEECH_KEY, 'content-type': 'audio/wav' }, body: audio, signal: AbortSignal.timeout(8000),
      });
      if (res.ok) return { text: String((await res.json())?.text ?? '').trim(), ms: Date.now() - t0 };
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
      const qs = new URLSearchParams({ lang: l, prompt: sttPrompt(question) });
      const res = await fetchFn(`${url}/stt?${qs}`, {
        method: 'POST',
        headers: { 'x-key': env.KAGGLE_SPEECH_KEY, 'content-type': 'application/octet-stream' },
        body: audio,
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) {
        const out = await res.json();
        const text = String(out?.text ?? '').trim();
        return text ? { text, ms: Date.now() - t0 } : null;
      }
      if (res.status === 401) return null;
    } catch {}
    // the tunnel may have moved: re-read the address once
  }
  return null;
}
