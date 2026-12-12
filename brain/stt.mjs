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
export function sttPrompt(question = '') {
  return (DOMAIN_PROMPT + (question ? ' ' + String(question).slice(0, 200) : '')).slice(0, 400);
}

/**
 * Transcribe one utterance (wav / webm bytes). Resolves to { text, ms } or null when the GPU server is not reachable,
 * so the caller falls back to the in-browser recogniser.
 */
export async function transcribeRemote(audio, { lang = 'en', question = '' } = {}, { env = process.env, fetchFn = fetch } = {}) {
  if (!sttConfigured(env) || !audio?.length) return null;
  const l = /^hi/i.test(lang) ? 'hi' : /^en/i.test(lang) ? 'en' : 'auto';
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
