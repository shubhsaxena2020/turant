// Neural speech uses one output clock. The current sentence and the next two
// can synthesize/decode concurrently, but only schedule in transcript order.
import { currentProfile } from './account';
import { selectedVoice, stockLine } from './voiceChoice';
import { speechLanguageCodes } from './speechLanguages';

const MAX_CHARS = 380;
const FADE = 0.008;

export function voiceChunks(text: string): string[] {
  const chunks: string[] = [];
  for (let sentence of text.trim().replace(/\s+/g, ' ').split(/(?<=[?!।.؟۔])\s+/u)) {
    while (sentence.length > MAX_CHARS) {
      const space = sentence.lastIndexOf(' ', MAX_CHARS);
      const cut = space > 0 ? space : MAX_CHARS;
      chunks.push(sentence.slice(0, cut));
      sentence = sentence.slice(cut).trimStart();
    }
    if (sentence) chunks.push(sentence);
  }
  return chunks;
}

type Clip = { buffer: AudioBuffer; from: number; length: number };

/** Edge adds substantial digital silence around standalone MP3s. Keep breath
 * and release, trimming only quiet leading/trailing frames, never inner pauses. */
function trimEdges(buffer: AudioBuffer): Clip {
  const x = buffer.getChannelData(0);
  const frame = Math.ceil(buffer.sampleRate * 0.005);
  let first = -1;
  let last = 0;
  for (let i = 0; i < x.length; i += frame) {
    let sum = 0;
    const end = Math.min(i + frame, x.length);
    for (let j = i; j < end; j++) sum += x[j] * x[j];
    if (sum / (end - i) > 0.000001) {
      if (first < 0) first = i;
      last = end;
    }
  }
  const from = Math.max(0, first / buffer.sampleRate - 0.015);
  const end = first < 0 ? buffer.duration : Math.min(buffer.duration, last / buffer.sampleRate + 0.045);
  return { buffer, from, length: end - from };
}

/** Decode a playable prefix while the rest of an uncached MP3 is in flight.
 * The full decode supplies the continuation and a single clip for future replays. */
async function readProgressively(response: Response, ctx: AudioContext, onPrefix: (clip: Clip) => void) {
  const reader = response.body!.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let tried = false;
  let complete = false;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.byteLength;
      // At the route's 48 kbit/s, 2880 bytes span 480 ms, including the MP3 decoder delay.
      if (!tried && size >= 2880) {
        tried = true;
        void new Blob(chunks).arrayBuffer().then(bytes => ctx.decodeAudioData(bytes)).then(buffer => {
          if (complete) return;
          const clip = trimEdges(buffer);
          // Leave the last few MP3 frames to the full decode, away from its partial-frame boundary.
          const length = Math.min(clip.length, buffer.duration - clip.from - 0.065);
          if (length > 0.12 && buffer.getChannelData(0).some(x => Math.abs(x) > 0.003))
            onPrefix({ ...clip, length });
        }).catch(() => undefined); // Browsers that need a complete MP3 use the full decode.
      }
    }
  } finally { complete = true; reader.releaseLock(); }
  return trimEdges(await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer()));
}

class NeuralVoice {
  rate = 1;
  active: PlaybackQueue | null = null;
  private ctx: AudioContext | null = null;
  private clips = new Map<string, Promise<Clip | null>>();

  usable() {
    return typeof window !== 'undefined' && !!window.AudioContext && /^https?:$/.test(location.protocol)
      && new URLSearchParams(location.search).get('voice') !== 'device';
  }

  context() {
    return this.ctx ??= new AudioContext();
  }

  async load(text: string, lang: string, onPrefix?: (clip: Clip) => void): Promise<Clip | null> {
    if (!this.usable()) return null;
    const voice = selectedVoice(lang);
    if (!voice) return null;
    const langs = speechLanguageCodes();
    const key = voice + '|' + (langs ?? '') + '|' + text;
    const hit = this.clips.get(key);
    if (hit) return hit;
    const fetchClip = async () => {
      const ctx = this.context();
      const line = stockLine(lang, text);
      const request = { headers: { 'x-turant': '1' }, signal: AbortSignal.timeout(9500) };
      const asset = line && await fetch(new URL('/voices/' + voice + '/' + line + '.mp3', document.baseURI), request).catch(() => null);
      const r = asset && asset.ok && asset.headers.get('content-type')?.startsWith('audio/')
        ? asset : await fetch('/api/tts?' + new URLSearchParams({ l: lang, v: voice, t: text, ...(langs && { langs }) }), request);
      if (!r.ok || !r.headers.get('content-type')?.startsWith('audio/')) return null;
      if (onPrefix && r !== asset && r.body) return readProgressively(r, ctx, onPrefix);
      return trimEdges(await ctx.decodeAudioData(await r.arrayBuffer()));
    };
    const job = fetchClip().catch(() => null);
    this.clips.set(key, job);
    if (this.clips.size > 40) this.clips.delete(this.clips.keys().next().value!);
    const clip = await job;
    if (!clip && this.clips.get(key) === job) this.clips.delete(key);
    return clip;
  }

  /** Called on a user gesture as well as before playback. Autoplay rejection
   * must release the queue so the device-voice fallback can run. */
  async unlock(): Promise<boolean> {
    if (!this.usable()) return false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const ctx = this.context();
      if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise<void>(ok => { timer = setTimeout(ok, 750); })]);
      return ctx.state === 'running';
    } catch { return false; }
    finally { clearTimeout(timer); }
  }

  prefetch(text: string, lang: string) {
    for (const part of (stockLine(lang, text) ? [text.trim()] : voiceChunks(text)).slice(0, 3)) void this.load(part, lang);
  }

  stop() { this.active?.stop(); }
}

export const neuralVoice = new NeuralVoice();

type Part = {
  text: string;
  lang: string;
  state: 'waiting' | 'loading' | 'ready' | 'playing';
  clip?: Clip | null;
  resumeFrom?: number;
  source?: AudioBufferSourceNode;
  startTimer?: ReturnType<typeof setTimeout>;
};

export class PlaybackQueue {
  private parts: Part[] = [];
  private waiters: (() => void)[] = [];
  private until = 0;
  private unlocked: Promise<boolean> = Promise.resolve(false);
  onStart?: () => void;
  onSpeaking?: (value: boolean) => void;

  constructor(private lang: string, private fallback: (text: string, lang: string) => Promise<void>, private stopFallback: () => void) {}

  get speaking() { return this.parts.length > 0; }

  add(text: string, lang = this.lang) {
    if (currentProfile()?.voice_on === false) return;
    const chunks = stockLine(lang, text) ? [text.trim()] : voiceChunks(text);
    if (!chunks.length) return;
    const first = !this.speaking;
    if (first) {
      neuralVoice.active?.stop();
      neuralVoice.active = this;
      this.unlocked = neuralVoice.unlock();
    }
    this.parts.push(...chunks.map(t => ({ text: t, lang, state: 'waiting' as const })));
    if (first) { this.onStart?.(); this.onSpeaking?.(true); }
    this.pump();
  }

  private pump() {
    const ahead = this.parts.slice(0, 3);
    for (const part of ahead) {
      if (part.state !== 'waiting') continue;
      if (!neuralVoice.usable()) { part.state = 'ready'; continue; }
      part.state = 'loading';
      // Only the front of an empty output graph benefits from partial decoding.
      const onPrefix = part === this.parts[0] && !this.until ? (clip: Clip) => {
        void this.unlocked.then(ok => {
          if (!ok || this.parts[0] !== part || part.state !== 'loading') return;
          part.resumeFrom = clip.from + clip.length - FADE * neuralVoice.rate;
          this.parts.unshift({ text: part.text, lang: part.lang, clip, state: 'ready' });
          this.pump();
        });
      } : undefined;
      void Promise.all([this.unlocked, neuralVoice.load(part.text, part.lang, onPrefix)]).then(([ok, clip]) => {
        if (!this.parts.includes(part)) return;
        if (clip && part.resumeFrom !== undefined) {
          const from = Math.max(clip.from, part.resumeFrom);
          const length = clip.from + clip.length - from;
          if (length <= 0) return this.finish(part);
          part.clip = { ...clip, from, length };
        } else part.clip = ok ? clip : null;
        part.state = 'ready';
        this.pump();
      });
    }
    for (const part of ahead) {
      if (part.state === 'playing' && part.source) continue;
      if (part.state !== 'ready') break;
      if (!part.clip) {
        if (part === this.parts[0]) {
          part.state = 'playing';
          void this.fallback(part.text, part.lang).then(() => this.finish(part), () => this.finish(part));
        }
        break;
      }
      const ctx = neuralVoice.context();
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      const rate = neuralVoice.rate;
      source.buffer = part.clip.buffer;
      source.playbackRate.value = rate;
      const duration = part.clip.length / rate;
      const fade = Math.min(FADE, duration / 2);
      const start = Math.max(ctx.currentTime + 0.005, this.until - fade);
      this.until = start + duration;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(1, start + fade);
      gain.gain.setValueAtTime(1, this.until - fade);
      gain.gain.linearRampToValueAtTime(0, this.until);
      source.connect(gain).connect(ctx.destination);
      part.state = 'playing';
      part.source = source;
      source.onended = () => { source.disconnect(); gain.disconnect(); this.finish(part); };
      if (part.resumeFrom === undefined) part.startTimer = setTimeout(() => window.dispatchEvent(new CustomEvent('turant-voice-start', { detail: part.text })), (start - ctx.currentTime) * 1000);
      source.start(start, part.clip.from, part.clip.length);
    }
  }

  private finish(part: Part) {
    const at = this.parts.indexOf(part);
    if (at < 0) return;
    this.parts.splice(at, 1);
    if (this.speaking) this.pump();
    else this.settle();
  }

  private settle() {
    this.until = 0;
    if (neuralVoice.active === this) neuralVoice.active = null;
    this.onSpeaking?.(false);
    for (const done of this.waiters.splice(0)) done();
  }

  idle(): Promise<void> {
    return this.speaking ? new Promise(done => this.waiters.push(done)) : Promise.resolve();
  }

  stop() {
    if (!this.speaking) return;
    const parts = this.parts.splice(0);
    for (const part of parts) {
      clearTimeout(part.startTimer);
      part.source?.stop();
      if (part.state === 'playing' && !part.source) this.stopFallback();
    }
    this.settle();
  }
}
