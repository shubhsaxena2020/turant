// SpeechService: one small interface for speech-to-text and text-to-speech.
// Today it is backed by the browser Web Speech API; it can be swapped for
// Bhashini or another Indic ASR/TTS without touching the screens.

import { addSpeechHints, type RecognitionHints } from './speechHints';
import { neuralVoice, PlaybackQueue } from './voice';
import { readSpeechLanguages, replyVoice } from './speechLanguages';

export type SpeechErrorCode = 'not-allowed' | 'network' | 'no-speech' | 'unsupported' | 'audio-capture' | 'aborted' | 'other';

export interface ListenCallbacks {
  /** Running transcript (final + interim) for word-by-word display. */
  onInterim(text: string): void;
  /** Called once with the whole utterance and average recogniser confidence (0 = unknown). */
  onFinal(text: string, confidence: number): void;
  onActivity?(): void;
  onSessionBreak?(): void;
  onError(code: SpeechErrorCode): void;
  onEnd(): void;
}

export interface ListenOptions {
  /** Share the metered, echo-cancelled capture on engines accepting a live audio track. */
  audioTrack?: MediaStreamTrack;
  /** Stop after this much silence once speech has started. */
  silenceMs?: number;
  /** Give up if nothing is heard at all for this long. */
  initialSilenceMs?: number;
}

export interface ListenHandle {
  /** Stop and deliver what was heard so far ("Done"). */
  stop(): void;
  /** Voice heard by our own meter: keep the turn open (the speech service may be returning nothing). */
  poke?(): void;
  /** Stop and discard. */
  abort(): void;
}

export interface SpeechService {
  readonly canListen: boolean;
  readonly canSpeak: boolean;
  listen(lang: string, cb: ListenCallbacks, opts?: ListenOptions): ListenHandle;
  speak(text: string, lang: string): Promise<void>;
  cancelSpeech(): void;
  /** true / false once the device voice list is known, undefined while unknown. */
  hasVoice(lang: string): boolean | undefined;
}

// Minimal typings for the vendor-prefixed API.
interface RecResultAlt {
  transcript: string;
  confidence: number;
}
interface RecResult {
  isFinal: boolean;
  0: RecResultAlt;
  length: number;
}
interface RecEvent {
  resultIndex: number;
  results: { length: number; [i: number]: RecResult };
}
interface Recognition extends RecognitionHints {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(track?: MediaStreamTrack): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onsoundstart: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

function getRecognitionCtor(): RecognitionCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

function mapError(code: string): SpeechErrorCode {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'not-allowed';
    case 'network':
      return 'network';
    case 'no-speech':
      return 'no-speech';
    case 'audio-capture':
      return 'audio-capture';
    case 'aborted':
      return 'aborted';
    case 'language-not-supported':
      return 'unsupported';
    default:
      return 'other';
  }
}

/** A pause after a connective or unfinished ID is often inside the same thought. */
export function pauseFor(text: string, silenceMs: number): number {
  if (/(?:^|\s)(?:\d[\d,.]*|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|crore|ek|do|teen|das|bees|paanch|dedh|sau|hazaar|hazar|एक|दो|तीन|दस|बीस|पाँच|सौ|हज़ार|हजार|लाख|करोड़)[,.। …]*$/iu.test(text.trim()))
    return Math.max(silenceMs, 3800);
  return /(?:^|\s)(?:and|but|because|aur|lekin|phir|और|लेकिन|फिर|क्योंकि|UTR|UPI)[, …]*$/iu.test(text.trim())
    ? Math.max(silenceMs, 3200) : silenceMs;
}

export class WebSpeechService implements SpeechService {
  readonly canListen: boolean;
  readonly canSpeak: boolean;
  private withoutHints = new Set<string>();
  private voices: SpeechSynthesisVoice[] = [];
  private voicesKnown = false;
  private hasSynth: boolean;

  constructor() {
    this.canListen = !!getRecognitionCtor();
    this.hasSynth = typeof window !== 'undefined' && 'speechSynthesis' in window;
    this.canSpeak = this.hasSynth || neuralVoice.usable();
    if (this.hasSynth) {
      const load = () => {
        this.voices = window.speechSynthesis.getVoices();
        if (this.voices.length) this.voicesKnown = true;
      };
      load();
      window.speechSynthesis.addEventListener?.('voiceschanged', load);
    }
  }

  listen(requestedLang: string, cb: ListenCallbacks, opts: ListenOptions = {}): ListenHandle {
    const lang = readSpeechLanguages()?.[0] ?? requestedLang;
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setTimeout(() => {
        cb.onError('unsupported');
        cb.onEnd();
      }, 0);
      return { stop() {}, abort() {} };
    }
    const silenceMs = opts.silenceMs ?? 2500;
    const initialMs = opts.initialSilenceMs ?? 8000;
    const rec = new Ctor();
    const startRecognition = () => opts.audioTrack ? rec.start(opts.audioTrack) : rec.start();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let hinted = !this.withoutHints.has(lang) && addSpeechHints(rec);

    let finals: { text: string; conf: number }[] = [];
    let interim = '';
    let heardAnything = false;
    let aborted = false;
    let finished = false;
    let stopping = false;
    let failed = false;
    let restarts = 0;
    const restartUntil = Date.now() + 60_000;
    const previous: typeof finals = [];
    const segments = () => [...previous, ...finals, ...(interim.trim() ? [{ text: interim.trim(), conf: 0 }] : [])];
    const transcript = () => segments().map(f => f.text).join(' ').trim();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const arm = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        stopping = true;
        try {
          rec.stop();
        } catch {
          /* already stopped */
        }
      }, ms);
    };

    rec.onresult = (e) => {
      heardAnything = true;
      // Rebuild from all results; Android Chrome repeats growing results, so
      // a final that extends the previous one replaces it.
      const nextFinals: { text: string; conf: number }[] = [];
      interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0].transcript.trim();
        if (!text) continue;
        if (r.isFinal) {
          const last = nextFinals[nextFinals.length - 1];
          if (last && text.startsWith(last.text + ' ')) nextFinals[nextFinals.length - 1] = { text, conf: r[0].confidence };
          else nextFinals.push({ text, conf: r[0].confidence });
        } else {
          interim += ' ' + text;
        }
      }
      finals = nextFinals;
      // Engines can end a native session at each sentence. Bound consecutive
      // empty restarts, while keeping productive sessions in the same turn.
      if (finals.length || interim.trim()) restarts = 0;
      cb.onInterim(transcript());
      cb.onActivity?.();
      if (!stopping) arm(pauseFor(transcript(), silenceMs));
    };
    rec.onsoundstart = () => {
      cb.onActivity?.();
      if (!stopping) arm(initialMs);
    };
    rec.onerror = (e) => {
      if (hinted && e.error === 'phrases-not-supported') {
        hinted = false;
        this.withoutHints.add(lang);
        rec.phrases = [];
        return; // onend uses the existing bounded restart and silence deadline
      }
      const code = mapError(e.error);
      if (code === 'aborted') return;
      if (code === 'no-speech' && heardAnything) return;
      failed = true;
      cb.onError(code);
    };
    rec.onend = () => {
      if (finished) return;
      if (!stopping && !failed && !aborted && restarts < 2 && Date.now() < restartUntil) {
        restarts++;
        previous.push(...finals);
        if (interim.trim()) previous.push({ text: interim.trim(), conf: 0 });
        finals = [];
        interim = '';
        try {
          cb.onSessionBreak?.();
          startRecognition();
          return; // keep the existing silence deadline across browser sessions
        } catch { /* deliver the accumulated turn */ }
      }
      clearTimeout(timer);
      finished = true;
      if (!aborted) {
        const text = transcript();
        const confs = segments().map((f) => f.conf).filter((c) => c > 0);
        // Interim-only text (user tapped Done mid-word) counts as unknown confidence.
        const conf = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : 0;
        if (text) cb.onFinal(text, conf);
      }
      cb.onEnd();
    };

    try {
      startRecognition();
      arm(initialMs);
    } catch {
      setTimeout(() => {
        cb.onError('other');
        cb.onEnd();
      }, 0);
    }

    return {
      stop: () => {
        stopping = true;
        try {
          rec.stop();
        } catch {
          /* ignore */
        }
      },
      poke: () => {
        if (!finished && !stopping) arm(pauseFor(transcript(), silenceMs));
      },
      abort: () => {
        aborted = true;
        try {
          rec.abort();
        } catch {
          /* ignore */
        }
      },
    };
  }

  private pickVoice(lang: string, localOnly = false): SpeechSynthesisVoice | undefined {
    const norm = (l: string) => l.replace('_', '-').toLowerCase();
    const want = norm(lang);
    const prefix = want.slice(0, 2);
    const voices = localOnly ? this.voices.filter(v => v.localService) : this.voices;
    return voices.find((v) => norm(v.lang) === want) ?? voices.find((v) => norm(v.lang).startsWith(prefix));
  }

  private voiceLang(text: string, lang: string) {
    return lang === 'en-IN' && /[\u0900-\u097f]/u.test(text) ? 'hi-IN' : lang;
  }

  hasLocalVoice(text: string, lang: string) {
    return !!this.pickVoice(this.voiceLang(text, lang), true);
  }

  hasVoice(lang: string): boolean | undefined {
    if (neuralVoice.usable()) return true;
    if (!this.hasSynth) return false;
    if (!this.voicesKnown) return undefined;
    return !!this.pickVoice(lang);
  }

  private finishDevice?: () => void;
  slowDown() { neuralVoice.rate = 0.8; }

  speak(text: string, lang: string): Promise<void> {
    const locale = replyVoice(text, lang);
    const queue = new PlaybackQueue(locale, (t, l, started) => this.deviceSpeak(t, l, started),
      () => this.cancelDevice(), t => this.hasLocalVoice(t, locale));
    queue.add(text);
    return queue.idle();
  }

  deviceSpeak(text: string, lang: string, started?: () => void): Promise<void> {
    if (!this.hasSynth) return Promise.resolve();
    return new Promise((resolve) => {
      const synth = window.speechSynthesis;
      this.cancelDevice();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = this.voiceLang(text, lang);
      const v = this.pickVoice(u.lang, !!started);
      if (v) u.voice = v;
      u.rate = 0.95 * neuralVoice.rate;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        this.finishDevice = undefined;
        resolve();
      };
      // Some devices never fire onend (or have no voice): never block the flow.
      const guard = setTimeout(() => { finish(); synth.cancel(); }, Math.min(30000, 2500 + text.length * 90));
      this.finishDevice = finish;
      u.onstart = () => {
        if (done) return;
        started?.();
        window.dispatchEvent(new CustomEvent('turant-voice-start', { detail: text }));
      };
      u.onend = finish;
      u.onerror = finish;
      try {
        synth.speak(u);
      } catch {
        finish();
      }
    });
  }

  cancelSpeech(): void {
    neuralVoice.stop();
    this.cancelDevice();
  }

  cancelDevice(): void {
    this.finishDevice?.();
    if (this.hasSynth) window.speechSynthesis.cancel();
  }
}

/**
 * Plays a known transcript word by word through the same callbacks as real
 * speech. Used by the "Try a sample" demo so the flow works without a mic.
 */
export function simulateListen(text: string, cb: ListenCallbacks, wordMs = 170): ListenHandle {
  const words = text.split(/\s+/).filter(Boolean);
  let i = 0;
  let stopped = false;
  const finish = (deliver: boolean) => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    if (deliver) cb.onFinal(words.join(' '), 0.93);
    cb.onEnd();
  };
  const timer = setInterval(() => {
    i++;
    cb.onInterim(words.slice(0, i).join(' '));
    cb.onActivity?.();
    if (i >= words.length) setTimeout(() => finish(true), 450);
    if (i >= words.length) clearInterval(timer);
  }, wordMs);
  return { stop: () => finish(true), abort: () => finish(false) };
}

export const speech = new WebSpeechService();
