// One listening turn: mic (or a simulated transcript for the demo), live words,
// a live waveform from the microphone, earcons, and a single outcome callback.
//
// Why the meter: the browser's speech service can fail silently (no permission prompt answered,
// a muted mic, or a browser whose speech service returns nothing). Reading the microphone
// ourselves shows the user that we are recording, and tells "you were silent" apart from
// "you spoke but this browser gave no words", so the app can say what went wrong.
import { micActivity } from '../head/activity';
import { useCallback, useEffect, useRef, useState } from 'react';
import { pauseFor, simulateListen, speech, type ListenHandle, type SpeechErrorCode } from './speech';
import { MicLevel, micConstraints } from './micLevel';
import { cue } from './cues';
import { loadWhisper, remoteSttReady, transcribe } from './whisper';

/** 'no-words': sound reached the mic but the speech service returned nothing. 'silent': the mic gave no sound.
 * 'model': the person spoke, but the in-page speech model could not download (a weak connection). */
export type ListenErrorCode = SpeechErrorCode | 'no-words' | 'silent' | 'model';

export type Outcome =
  | { kind: 'heard'; text: string; confidence: number; simulated: boolean }
  | { kind: 'nothing' }
  | { kind: 'error'; code: ListenErrorCode };

export interface ListenRequest {
  lang: string;
  /** Demo: play this transcript word by word instead of using the mic. */
  simulate?: string | null;
  /** Free-form chat and opening story use a conversational pause between phrases. */
  conversation?: boolean;
  numberAnswer?: boolean;
  /** End of turn after this much silence (2.0s for a story, 1.2s for yes/no). */
  silenceMs?: number;
  /**
   * Voice call: a pause between sentences must not end the turn. With live words, a short pause (silenceMs) ends it
   * only after a question or a request; a statement waits STATEMENT_PAUSE_MS. With in-page Whisper only, the
   * recording so far is read at the first pause while the microphone keeps listening; if the person goes on, that
   * reading is dropped and the turn continues, otherwise it is the answer (no extra wait: Whisper had to run anyway).
   */
  smartPause?: boolean;
  onOutcome: (o: Outcome) => void;
}

/** After a statement (no question yet) the turn ends after this much silence; never longer than PAUSE_CEILING_MS. */
export const STATEMENT_PAUSE_MS = 2450;
export const PAUSE_CEILING_MS = 3200;
/** A free-form turn ends after this much real silence; 1.28 s cut a long question at its first breath (the thinking pause after "...hear me properly?"). */
export const CONVERSATION_PAUSE_MS = 2000;

/** Recognisers sometimes punctuate the helpline as a clock time, e.g. "I already called 19.30". */
export function heardOutcome(text: string, confidence: number, simulated = false) {
  const transcript = text.replace(/\b((?:I|we) (?:have |had )?(?:already )?(?:called|dialled|dialed))\s+19[.:]30\b(?![.:]\d)/gi, '$1 1930');
  return { kind: 'heard' as const, text: transcript, confidence, simulated };
}

/** With remote STT, send one finalized recording after a natural thinking pause. */
export function recorderTurnEnded(quietFor: number, listeningFor: number, silenceMs: number) {
  return listeningFor >= 90_000 || quietFor >= Math.max(STATEMENT_PAUSE_MS, silenceMs);
}

/** Do the words so far ask something (a question or a request)? Then a short pause means they have finished. */
export function asksSomething(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t) return false;
  if (/[?？]["')\s]*$/.test(t)) return true;
  const parts = t.split(/[.!।]+\s+/).filter(Boolean);
  const last = parts[parts.length - 1] ?? t;
  return (
    /^(what|what's|how|why|where|when|who|whom|which|can|could|should|would|will|shall|is|are|am|do|does|did|was|were|have|has|tell me|give me|please|explain|help)\b/.test(last) ||
    /\b(kya|kaise|kab|kahan|kahaan|kyun|kyon|kaun|kitna|kitne|batao|bataiye|bataye|karoon|karun|karu|kijiye)\b/.test(last) ||
    /क्या|कैसे|कब|कहाँ|क्यों|कौन|कितना|बताइए|बताओ|करूँ|करूं/.test(last)
  );
}

/**
 * smartPause with in-page Whisper only: may the early reading of the turn end it? Only once it has been back for 250 ms
 * (voice heard on the audio thread while Whisper held the page arrives first), and, when it reads as a statement, only
 * after the same statement pause as the live-words path: a person who pauses after "I sent two thousand rupees." and
 * then starts the question softly was cut off when the reading came back first.
 */
export function earlyReadingEnds(said: string, quietFor: number, settledFor: number): boolean {
  if (quietFor > 10000) return true; // a slow first model load: stop listening anyway
  const wait = pauseFor(said, asksSomething(said) ? 0 : STATEMENT_PAUSE_MS);
  return settledFor > 250 && quietFor > wait;
}

export function useBrowserWords(result: { text: string; conf: number }, canReplay: boolean, laterVoice: boolean) {
  if (!canReplay) return true;
  return !laterVoice && result.text.trim().split(/\s+/).length >= 3 && (result.conf === 0 || result.conf >= 0.6);
}

/** Profiling only: when the eval harness creates window.__turantListen, the end-of-turn steps are timed into it. */
const mark = (ev: string, extra?: number) => (globalThis as { __turantListen?: { ev: string; t: number; ms?: number }[] }).__turantListen?.push({ ev, t: performance.now(), ms: extra });

const BARS = 28;

/** `?speech=whisper`: skip the browser's recogniser and use only our recorder + in-page Whisper
 *  (machines where Chrome's recogniser misbehaves, and demo recordings that feed a voice clip as the microphone). */
const whisperOnly = () => {
  try {
    // `?speech=gpu`: the same recorder path, transcribed by the Kaggle GPU model first (remembered on this device;
    // `?speech=browser` switches back)
    const q = new URLSearchParams(location.search).get('speech');
    if (q === 'gpu' || q === 'browser') localStorage.setItem('turant.speech', q);
    const pick = q ?? localStorage.getItem('turant.speech');
    // by default every phone and laptop uses the brain's big model whenever it is up (Chrome's recogniser garbles far or fast speech)
    return q === 'whisper' || pick === 'gpu' || (pick !== 'browser' && remoteSttReady());
  } catch {
    return false;
  }
};
const quietBars = () => Array.from({ length: BARS }, () => 0.06);

/** Phones: Chrome on Android can starve the speech service if we also hold the mic, so we only meter on desktop. */
export const canMeter = () =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && (whisperOnly() || !speech.canListen || !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent));

interface Meter {
  track: MediaStreamTrack;
  peak: number;
  working: boolean;
  detector: MicLevel;
  /** Called on every frame where the microphone hears a voice-level sound. */
  onVoice?: () => void;
  /** Stop recording and return what was recorded (null if this browser cannot record). */
  stopRecording(): Promise<Blob | null>;
  /** What has been recorded so far (up to the last 250 ms), while recording goes on. */
  snapshot(): Blob | null;
  close(): void;
}

/** Open the microphone and feed a rolling waveform. Rejects with the getUserMedia error. */
async function openMeter(onBars: (b: number[], tooLow: boolean) => void, recorder: boolean): Promise<Meter> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: micConstraints });
  let ctx: AudioContext | undefined;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new Ctx();
    return await attachMeter(ctx, stream, onBars, recorder);
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    void ctx?.close().catch(() => undefined);
    throw error;
  }
}

async function attachMeter(ctx: AudioContext, stream: MediaStream, onBars: (b: number[], low: boolean) => void, recorder: boolean): Promise<Meter> {
  // Keep a recording too: if the browser's speech service returns nothing, Whisper reads this instead.
  const chunks: Blob[] = [];
  let rec: MediaRecorder | null = null;
  try {
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.start(250);
  } catch {
    rec = null;
  }
  // Created after the permission prompt, the context can start suspended (no user gesture left): resume it.
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  // Measure only the speech band (about 250 Hz to 3.8 kHz): fans, traffic rumble and hiss don't count as voice.
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 250;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3800;
  src.connect(hp);
  hp.connect(lp);
  lp.connect(an);
  const buf = new Float32Array(an.fftSize);
  let bars = quietBars();
  const detector = new MicLevel(recorder);
  // one RMS reading every ~43 ms (16 render quanta), measured on the audio thread
  let level: AudioWorkletNode | null = null;
  try {
    const code = `registerProcessor('turant-level', class extends AudioWorkletProcessor {
      constructor() { super(); this.m = 0; this.n = 0; }
      process(inputs) {
        const c = inputs[0] && inputs[0][0];
        if (c) { let s = 0; for (let k = 0; k < c.length; k++) s += c[k] * c[k]; this.m += s / c.length; }
        if (++this.n >= 16) { this.port.postMessage([Math.sqrt(this.m / this.n), currentTime * 1000]); this.m = 0; this.n = 0; }
        return true;
      }
    });`;
    const url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    level = new AudioWorkletNode(ctx, 'turant-level', { numberOfInputs: 1, numberOfOutputs: 0 });
    lp.connect(level);
  } catch {
    level = null; // no AudioWorklet: the page-thread meter alone
  }
  let raf = 0;
  let last = 0;
  const m: Meter = {
    track: stream.getAudioTracks()[0],
    peak: 0,
    working: false,
    detector,
    snapshot() {
      return rec && chunks.length ? new Blob(chunks, { type: rec.mimeType || 'audio/webm' }) : null;
    },
    stopRecording() {
      if (!rec) return Promise.resolve(null);
      const r = rec;
      rec = null;
      return new Promise((resolve) => {
        const done = () => resolve(chunks.length ? new Blob(chunks, { type: r.mimeType || 'audio/webm' }) : null);
        if (r.state === 'inactive') return done();
        r.onstop = done;
        try {
          r.stop();
        } catch {
          done();
        }
      });
    },
    close() {
      try {
        rec?.stop();
      } catch {
        /* already stopped */
      }
      cancelAnimationFrame(raf);
      if (level) level.port.onmessage = null;
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close().catch(() => undefined);
    },
  };
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (now - last < 60) return;
    last = now;
    m.working ||= ctx.state === 'running';
    an.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = buf[i];
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buf.length);
    m.peak = Math.max(m.peak, rms);
    if (!level && detector.observe(rms, now)) m.onVoice?.();
    const h = Math.min(1, Math.max(0.06, Math.sqrt(rms) * 2.2)); // sqrt: quiet speech still moves the bars
    bars = [...bars.slice(1), h];
    onBars(bars, detector.tooLow);
  };
  raf = requestAnimationFrame(tick);
  if (level) level.port.onmessage = ({ data: [rms, ms] }: MessageEvent<[number, number]>) => {
    m.working = true;
    m.peak = Math.max(m.peak, rms);
    if (detector.observe(rms, ms)) m.onVoice?.();
  };
  return m;
}

export function useListen() {
  const [listening, setListening] = useState(false);
  const [live, setLive] = useState('');
  const [level, setLevel] = useState(1);
  const [tooLow, setTooLow] = useState(false);
  const [bars, setBars] = useState<number[]>(quietBars);
  /** Whisper is reading the recording (after the browser's speech service returned nothing). */
  const [transcribing, setTranscribing] = useState(false);
  /** One-time model download, 0..1 (undefined once it is cached / not downloading). */
  const [modelProgress, setModelProgress] = useState<number | undefined>(undefined);
  useEffect(() => {
    micActivity(listening || transcribing, listening ? Math.max(...bars) : 0);
  }, [listening, transcribing, bars]);
  useEffect(() => () => micActivity(false, 0), []);
  const handle = useRef<ListenHandle | null>(null);
  const meter = useRef<Meter | null>(null);
  const generation = useRef(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      generation.current++;
      handle.current?.abort();
      meter.current?.close();
    };
  }, []);

  // Without a real meter (demo, phones), the waveform follows speech activity and settles in silence.
  useEffect(() => {
    if (!listening || meter.current) return;
    const id = setInterval(() => {
      setLevel((l) => Math.max(1, l * 0.9));
      setBars((b) => {
        const lv = Math.max(0, (level - 1) / 0.18);
        const t = Date.now() / 140;
        return b.map((_, i) => Math.max(0.06, lv * (0.35 + 0.65 * Math.abs(Math.sin(t + i * 0.9)))));
      });
    }, 90);
    return () => clearInterval(id);
  }, [listening, level]);

  const start = useCallback((req: ListenRequest) => {
    if (handle.current) return;
    speech.cancelSpeech();
    setLive('');
    setTooLow(false);
    setBars(quietBars());
    setListening(true);
    const turn = ++generation.current;
    const current = () => alive.current && generation.current === turn;
    const recorderOnly = whisperOnly();
    const remoteRecorder = recorderOnly && remoteSttReady();
    cue('open');
    let result: { text: string; conf: number } | null = null;
    let voiceAfterServiceEnd = false;
    let error: ListenErrorCode | null = null;
    /** smartPause: an early Whisper reading of the whole turn (nobody spoke after it started), used instead of a new one. */
    let early: Promise<string> | null = null;
    /** An early reading still running (maybe dropped): wait for it before starting another, one model run at a time. */
    let earlyRunning: Promise<unknown> | null = null;
    const finish = async () => {
      if (!current()) return;
      handle.current = null;
      const m = meter.current;
      meter.current = null;
      const recording = m ? await m.stopRecording() : null;
      m?.close();
      if (!current()) return;
      setListening(false);
      setBars(quietBars());
      cue('close');
      if (error === 'aborted') return;
      // Only replay an unmeasured recording. A working meter reporting zero means actual silence.
      const meterDead = !!m && !m.working;
      const spoke = !!m && (meterDead || m.detector.heard);
      // Trust the browser's words when they look solid, or when we have no recording to fall back on.
      if (result && useBrowserWords(result, !!recording && spoke, voiceAfterServiceEnd)) {
        return req.onOutcome(heardOutcome(result.text, result.conf, !!req.simulate));
      }
      // The browser's speech service gave nothing (or failed) although the person spoke: read the recording ourselves.
      if (error) console.info('[turant] speech service error:', error);
      if (m) console.info('[turant] meter peak', m.peak.toFixed(4), 'floor', m.detector.floor.toFixed(4), 'recording', recording?.size ?? 0);
      // We hold the recording, so any speech-service failure (no words, network, a session that ended early) is recoverable.
      if (recording && spoke) {
        setTranscribing(true);
        let modelFailed = false;
        try {
          let text = early ? await early.catch(() => '') : '';
          if (!text) {
            if (earlyRunning) await earlyRunning.catch(() => undefined);
            text = await transcribe(recording, req.lang, (f) => current() && setModelProgress(f < 1 ? f : undefined));
          }
          if (!current()) return;
          if (text) return req.onOutcome(heardOutcome(text, 0));
        } catch (e) {
          console.warn('[turant] in-page Whisper failed', e); // model could not load (offline?): fall through to the message
          modelFailed = true;
        } finally {
          if (current()) {
            setTranscribing(false);
            setModelProgress(undefined);
          }
        }
        if (!current()) return;
        if (result && !voiceAfterServiceEnd) return req.onOutcome(heardOutcome(result.text, result.conf));
        return req.onOutcome({ kind: 'error', code: modelFailed ? 'model' : error === 'network' ? 'network' : 'no-words' });
      }
      if (error && error !== 'no-speech') return req.onOutcome({ kind: 'error', code: error });
      // Nothing came back. With a meter we know whether the person actually spoke.
      if (spoke) return req.onOutcome({ kind: 'error', code: 'no-words' });
      if (m && !meterDead && m.peak < 0.006) return req.onOutcome({ kind: 'error', code: 'silent' });
      req.onOutcome({ kind: 'nothing' });
    };
    const cb = {
      onInterim: (s: string) => current() && setLive(s),
      onActivity: () => current() && setLevel(1.18),
      onFinal: (text: string, conf: number) => {
        result = { text, conf };
      },
      onError: (code: SpeechErrorCode) => {
        error = code;
      },
      onEnd: () => void finish(),
    };
    if (req.simulate) {
      handle.current = simulateListen(req.simulate, cb, 150);
      return;
    }
    if (!speech.canListen && !canMeter()) {
      error = 'unsupported';
      setTimeout(() => void finish(), 0);
      return;
    }
    const begin = () => {
      if (!current()) return;
      const silenceMs = Math.max(req.conversation ? CONVERSATION_PAUSE_MS : (req.silenceMs ?? 2000) + 350, req.numberAnswer ? 3800 : 0);
      const m = meter.current;
      if (!m) {
        handle.current = speech.listen(req.lang, cb, { silenceMs, initialSilenceMs: 9000 });
        return;
      }
      // With our own meter the turn ends on OUR voice detection, not on the speech service's session:
      // Chrome on Windows can end its session ~2 s in while the person is still talking (and return no words),
      // which used to cut the recording short. The speech service only adds live words when it works.
      const t0 = Date.now();
      let lastVoice = 0;
      let firstVoice = 0;
      let gotWords = false;
      let prefetched = false;
      let srDone = recorderOnly || !speech.canListen;
      let awaitingNewWords = false;
      let ended = false;
      let closing: ReturnType<typeof setTimeout> | undefined;
      // smartPause state: voiceSeq counts voice frames (lastVoice also moves when the page stalls, so it cannot tell
      // whether the person spoke again); pending is the early Whisper reading started at the last pause.
      let voiceSeq = 0;
      let liveText = '';
      let pending: { seq: number; settledAt: number; said: string; text: Promise<string> } | null = null;
      /** Silence that ends the turn when live words are available. */
      const turnWait = () => pauseFor(result?.text || liveText, !req.smartPause || asksSomething(result?.text || liveText) ? silenceMs : Math.max(req.numberAnswer ? silenceMs : 0, STATEMENT_PAUSE_MS));
      const end = () => {
        if (ended) return;
        ended = true;
        clearInterval(watch);
        clearTimeout(closing);
        void finish();
      };
      /** Ask the speech service to deliver what it has, then end (at most 1.2 s later). */
      const wrapUp = () => {
        if (ended || closing) return;
        if (srDone) return end();
        try {
          sr.stop();
        } catch {
          /* already stopped */
        }
        closing = setTimeout(end, 1200);
      };
      const sr = srDone
        ? { stop: () => undefined, abort: () => undefined, poke: () => undefined }
        : speech.listen(
        req.lang,
        {
          ...cb,
          onSessionBreak: () => { awaitingNewWords = true; },
          onInterim: (s: string) => {
            if (awaitingNewWords && s.trim() && s !== liveText) {
              awaitingNewWords = false;
              voiceAfterServiceEnd = false;
            }
            if (s.trim()) {
              gotWords = true;
              if (s !== liveText) lastVoice = Date.now();
            }
            liveText = s;
            cb.onInterim(s);
          },
          onEnd: () => {
            srDone = true;
            // The service may end early (or with one misheard word) while the person is still talking:
            // only our own voice detection, or a tap, ends the turn.
            if (closing) end(); // only the meter's quiet deadline or an explicit stop closes the recorder
          },
        },
        // smartPause: the service must not close its session on the short pause after a statement
        { audioTrack: m.track, silenceMs: req.smartPause ? Math.max(silenceMs, PAUSE_CEILING_MS) : silenceMs, initialSilenceMs: 120000 },
      );
      // heard on the audio thread, possibly while Whisper held the page: it counts as speaking again
      m.onVoice = () => {
        if (srDone || awaitingNewWords) voiceAfterServiceEnd = true;
        voiceSeq++;
        lastVoice = Date.now();
        if (!firstVoice) firstVoice = lastVoice;
        sr.poke?.();
      };
      let lastTick = Date.now();
      const watch = setInterval(() => {
        const now = Date.now();
        // The page was busy (loading the speech model, a slow phone): the meter could not run, so that time is not
        // silence. Without this a turn ended mid-sentence right after the model finished loading.
        if (lastVoice && now - lastTick > 400) lastVoice += now - lastTick - 150;
        lastTick = now;
        // AudioWorklet frames can arrive after the page's timer. Wait for the
        // audio clock to confirm the same silence before closing a conversation.
        const wallQuiet = lastVoice ? now - lastVoice : 0;
        const quietFor = req.conversation && m.detector.heard ? Math.min(wallQuiet, m.detector.quietFor) : wallQuiet;
        if (!lastVoice && now - t0 > 9000) return wrapUp();
        if (req.conversation && lastVoice && quietFor >= turnWait()) {
          mark('turn-end', quietFor);
          return wrapUp();
        }
        if (remoteRecorder) {
          if (recorderTurnEnded(quietFor, now - t0, silenceMs)) {
            mark('turn-end', quietFor);
            wrapUp();
          }
          return;
        }
        // ~2 s of voice and still no words from the browser: it is probably failing. Start fetching the in-page
        // model now, while the person is still talking, instead of after they finish (first use: ~100 MB).
        if (!prefetched && firstVoice && (recorderOnly || (!gotWords && now - firstVoice > 2000))) {
          prefetched = true;
          void loadWhisper(req.lang).catch(() => undefined);
        }
        if (now - t0 > 45000) return wrapUp();
        if (!lastVoice) return;
        const textPath = gotWords && !recorderOnly;
        if (!req.smartPause || textPath) {
          if (quietFor > (textPath ? turnWait() : Math.max(silenceMs, STATEMENT_PAUSE_MS))) wrapUp();
          return;
        }
        // smartPause with in-page Whisper only: no words until the model reads the audio, so read it at the first pause
        // while still listening. Speaking again drops that reading (the next pause starts a new one).
        if (quietFor <= silenceMs) return;
        if (pending && pending.seq !== voiceSeq) pending = null;
        if (!pending) {
          if (earlyRunning) return; // a dropped reading is still running: one model run at a time
          const snap = m.snapshot();
          if (!snap) return wrapUp();
          mark('read-start', quietFor);
          const p = { seq: voiceSeq, settledAt: 0, said: '', text: Promise.resolve('') };
          p.text = transcribe(snap, req.lang)
            .catch(() => '')
            .then((t) => (p.said = t));
          const run = p.text.finally(() => {
            p.settledAt = Date.now();
            mark('read-back');
            if (earlyRunning === run) earlyRunning = null;
          });
          earlyRunning = run;
          pending = p;
          return;
        }
        // nobody spoke since the reading started: it is the whole turn (see earlyReadingEnds)
        if (earlyReadingEnds(pending.said, quietFor, pending.settledAt ? Date.now() - pending.settledAt : 0)) {
          mark('turn-end', quietFor);
          early = pending.text;
          wrapUp();
        }
      }, req.conversation ? 20 : 150);
      handle.current = {
        stop: wrapUp,
        abort: () => {
          ended = true;
          clearInterval(watch);
          clearTimeout(closing);
          sr.abort();
          void finish();
        },
      };
    };
    if (!canMeter()) return begin();
    // Ask for the microphone ourselves first: a clear permission prompt, and a real waveform.
    let pendingAbort = false;
    handle.current = {
      stop: () => {
        pendingAbort = true;
      },
      abort: () => {
        pendingAbort = true;
      },
    };
    openMeter((b, low) => {
      if (current()) { setBars(b); setTooLow(low); }
    }, remoteRecorder)
      .then((m) => {
        if (!current()) { m.close(); return; }
        meter.current = m;
        handle.current = null;
        if (pendingAbort) {
          m.close();
          meter.current = null;
          setListening(false);
          return;
        }
        begin();
      })
      .catch((e: unknown) => {
        if (!current()) return;
        handle.current = null;
        const name = (e as { name?: string })?.name ?? '';
        error = name === 'NotAllowedError' || name === 'SecurityError' ? 'not-allowed' : name === 'NotFoundError' || name === 'NotReadableError' || name === 'OverconstrainedError' ? 'audio-capture' : null;
        if (error) return void finish();
        begin(); // no meter, but the speech service may still work
      });
  }, []);

  const stop = useCallback(() => handle.current?.stop(), []);
  const abort = useCallback(() => {
    generation.current++;
    setTranscribing(false);
    setModelProgress(undefined);
    handle.current?.abort();
    handle.current = null;
    meter.current?.close();
    meter.current = null;
    setListening(false);
    setBars(quietBars());
  }, []);

  return { listening, live, level, bars, tooLow, transcribing, modelProgress, start, stop, abort };
}
