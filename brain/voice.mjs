// Turant's permanent spoken voice: ElevenLabs text-to-speech with a disk cache and a character budget.
// The key comes from ELEVENLABS_API_KEY and is never logged or returned. Any failure is a status code the site falls back on.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Sarah (premade, "Mature, Reassuring, Confident"): a voice-library Indian voice needs a paid plan, and this one speaks Hindi and Indian English.
export const DEFAULT_VOICE_ID = 'EXAVITQu4vr4xnSDxMaL';
export const MODEL = 'eleven_flash_v2_5';
export const FORMAT = 'mp3_44100_64';
export const MAX_TEXT = 600;
export const TIMEOUT_MS = 6000;
export const BUDGET = { chars: 8000, ms: 60 * 60_000 };
const DEFAULT_CACHE = fileURLToPath(new URL('./.tts-cache/', import.meta.url));

export function createTts({ env = process.env, fetchFn = fetch, cacheDir = DEFAULT_CACHE, now = Date.now } = {}) {
  const spent = [];
  const key = () => env.ELEVENLABS_API_KEY ?? '';
  const voice = () => env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;
  const fail = (status, error) => ({ status, error });

  async function speak(rawText) {
    const text = String(rawText ?? '').replace(/\s+/g, ' ').trim();
    if (!text) return fail(400, 'empty');
    if (text.length > MAX_TEXT) return fail(413, 'too long');
    if (!key()) return fail(503, 'unavailable');
    const name = createHash('sha256').update(`${voice()}|${MODEL}|${text}`).digest('hex') + '.mp3';
    try { return { status: 200, audio: await readFile(cacheDir + name) }; } catch { /* not cached yet */ }
    const t = now();
    while (spent.length && t - spent[0].t >= BUDGET.ms) spent.shift();
    if (spent.reduce((n, s) => n + s.chars, 0) + text.length > BUDGET.chars) return fail(429, 'slow down');
    spent.push({ t, chars: text.length });
    try {
      const res = await fetchFn(`https://api.elevenlabs.io/v1/text-to-speech/${voice()}?output_format=${FORMAT}`, {
        method: 'POST',
        headers: { 'xi-api-key': key(), 'content-type': 'application/json', accept: 'audio/mpeg' },
        body: JSON.stringify({ text, model_id: MODEL }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return fail(res.status === 429 ? 429 : 502, 'upstream request failed');
      const audio = Buffer.from(await res.arrayBuffer());
      if (audio.length < 200) return fail(502, 'upstream request failed');
      mkdir(cacheDir, { recursive: true }).then(() => writeFile(cacheDir + name, audio)).catch(() => {});
      return { status: 200, audio };
    } catch {
      return fail(504, 'upstream request failed');
    }
  }
  return { speak };
}
