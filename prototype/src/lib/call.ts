// The voice call's plumbing: the streamed brain turn (/api/call), a queue that speaks sentences as they arrive (the
// next one's audio is fetched while the current one plays), and barge-in (the person talks over Turant: it stops).
import type { LangCode } from './extract';
import type { Fields } from './report';
import { reportSummary } from './brain';
import { speech } from './speech';
import { neuralVoice } from './voice';

export type CallEvent =
  | { t: 'say'; text: string }
  | { t: 'tool'; name: string; said: boolean }
  | { t: 'card'; title: string; text: string }
  | { t: 'done'; reply: string; tools: string[]; sources: { title: string; url: string }[]; notes: string[]; action?: 'prepare'; guarded: boolean }
  | { t: 'error'; error: string };

export type CallError = 'offline' | 'busy' | 'bad';

/** Parse one NDJSON line into a known event, or null. Never trusts shapes from the network. */
export function parseEvent(line: string): CallEvent | null {
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(line);
  } catch {
    return null;
  }
  if (!j || typeof j !== 'object') return null;
  const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
  switch (j.t) {
    case 'say':
      return s(j.text, 600) ? { t: 'say', text: s(j.text, 600) } : null;
    case 'tool':
      return { t: 'tool', name: s(j.name, 40), said: j.said === true };
    case 'card':
      return { t: 'card', title: s(j.title, 80), text: s(j.text, 1500) };
    case 'done':
      return {
        t: 'done',
        reply: s(j.reply, 1500),
        tools: Array.isArray(j.tools) ? j.tools.filter((n): n is string => typeof n === 'string').slice(0, 12).map((n) => n.slice(0, 40)) : [],
        sources: Array.isArray(j.sources) ? j.sources.filter((x) => x && typeof x.url === 'string').slice(0, 4).map((x) => ({ title: s(x.title, 90), url: s(x.url, 300) })) : [],
        notes: Array.isArray(j.notes) ? j.notes.filter((n): n is string => typeof n === 'string').slice(0, 3).map((n) => n.slice(0, 300)) : [],
        ...(j.action === 'prepare' ? { action: 'prepare' as const } : {}),
        guarded: j.guarded === true,
      };
    case 'error':
      return { t: 'error', error: s(j.error, 80) };
    default:
      return null;
  }
}

/** No event from the brain this long after sending: the request is stuck. Try once more.
 *  Not sooner: a request sent a few seconds after a streamed turn can sit on a dead connection, and Chrome itself re-sends
 *  it on a new one after ~10 s (5 Dec: such requests reached Vercel ~10.5 s late). Aborting earlier (a 5 s "no headers"
 *  deadline, tried in dev_r9) killed the request before that, and the retry went out on the same dead connection: 4 of
 *  13 cases got no answer. A retry at 12 s goes on the fresh connection, and the brain answers it from the run already
 *  under way for that turn id. */
export const FIRST_EVENT_MS = 12_000;
/** Turant has started answering, then nothing at all (the brain sends a line every 3 s while it works) for this long:
 *  the end of the stream was lost. The turn ends with what was said, and the call goes on listening. */
export const TAIL_MS = 8_000;

/**
 * One call turn, streamed. Calls onEvent for each event as it arrives; rejects with a CallError.
 * If the request fails before any event, or no event arrives within FIRST_EVENT_MS, it is sent once more.
 * Both attempts carry the same turn id, so the brain runs the turn (and its actions) once even if both reach it.
 */
export async function streamCall(messages: { role: 'user' | 'assistant'; content: string }[], lang: LangCode, fields: Fields, onEvent: (e: CallEvent) => void, signal?: AbortSignal, firstEventMs = FIRST_EVENT_MS, tailMs = TAIL_MS): Promise<void> {
  const turn = Math.random().toString(36).slice(2, 12);
  for (let attempt = 0; ; attempt++) {
    let got = false;
    const stall = new AbortController();
    const timer = setTimeout(() => !got && stall.abort(), firstEventMs);
    try {
      return await streamOnce(messages, lang, fields, turn, (e) => ((got = true), onEvent(e)), signal ? AbortSignal.any([signal, stall.signal]) : stall.signal, tailMs, attempt > 0 ? altOrigin() : '');
    } catch (e) {
      // stuck or failed (the function could not reach the brain) before anything arrived: one more try is safe, the
      // brain runs a turn id once
      if (signal?.aborted || got || attempt >= 1 || e === 'busy' || e === 'bad') throw e === 'busy' || e === 'bad' ? e : ('offline' as CallError);
      console.info('[turant-call]', !stall.signal.aborted ? 'failed' : `no answer in ${firstEventMs} ms`, '- sending again');
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Experiment (exp/alt-origin, not on prod): `?alt=<host>` sends the retry to another host of the same deployment.
 * On the home network a request can sit on a dead connection for 10-19 s; a different origin gets its own connection.
 * The retry is a "simple" CORS request (text/plain, no custom headers, no cookies), so there is no preflight; the
 * function accepts it only from this deployment's own hosts.
 */
export function altOrigin(): string {
  try {
    const h = new URLSearchParams(location.search).get('alt') ?? '';
    return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.vercel\.app$/i.test(h) && h !== location.host ? 'https://' + h : '';
  } catch {
    return '';
  }
}

async function streamOnce(messages: { role: 'user' | 'assistant'; content: string }[], lang: LangCode, fields: Fields, turn: string, onEvent: (e: CallEvent) => void, signal: AbortSignal, tailMs: number, base = ''): Promise<void> {
  let r: Response;
  // one id per attempt, logged here and by /api/call and the brain, to find where a stalled request stopped
  const rid = Math.random().toString(36).slice(2, 10);
  console.info('[turant-call] request', rid, base ? 'via ' + base : '');
  const body = JSON.stringify({ turn, lang, report: reportSummary(fields), messages: messages.slice(-24).map(({ role, content }) => ({ role, content: content.slice(0, 2000) })) });
  try {
    r = base
      ? await fetch(`${base}/api/call?rid=${rid}`, { method: 'POST', mode: 'cors', credentials: 'omit', headers: { 'content-type': 'text/plain;charset=UTF-8' }, body, signal: AbortSignal.any([signal, AbortSignal.timeout(80_000)]) })
      : await fetch('/api/call', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-turant-rid': rid },
          body,
          signal: AbortSignal.any([signal, AbortSignal.timeout(80_000)]),
        });
  } catch {
    throw 'offline' as CallError;
  }
  if (r.status === 429) throw 'busy' as CallError;
  if (r.status === 400 || r.status === 413) throw 'bad' as CallError;
  if (!r.ok || !r.body) throw 'offline' as CallError;
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let ended = false;
  let said = '';
  let tail: ReturnType<typeof setTimeout> | undefined;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const ev = parseEvent(buf.slice(0, i));
        buf = buf.slice(i + 1);
        if (ev) {
          if (ev.t === 'done' || ev.t === 'error') ended = true;
          if (ev.t === 'say') said = (said + ' ' + ev.text).trim();
          onEvent(ev);
        }
      }
      // any line (heartbeats too) shows the stream is alive; once Turant has said something, silence means a lost end
      clearTimeout(tail);
      if (said && !ended) tail = setTimeout(() => void reader.cancel().catch(() => undefined), tailMs);
    }
  } catch {
    /* handled below */
  } finally {
    clearTimeout(tail);
  }
  if (ended) return;
  // the stream broke or went silent after Turant started answering: end the turn with what was said, so the call
  // speaks the rest of it and goes back to listening instead of hanging or asking them to repeat
  if (said && !signal.aborted) {
    console.info('[turant-call] stream end lost, finishing the turn from what arrived');
    onEvent({ t: 'done', reply: said, tools: [], sources: [], notes: [], guarded: false });
    return;
  }
  throw 'offline' as CallError;
}

/** A short acknowledgement, said when the answer has not started within a second (the person knows they were heard). */
export function ackFor(lang: string): string {
  return lang === 'hi-IN' ? 'Achha.' : 'Okay.';
}

/** What Turant says while a slow tool runs, if the model did not say anything first. */
export function fillerFor(tool: string, lang: string): string {
  const hi = lang === 'hi-IN';
  if (tool === 'deep_research') return hi ? 'Main ise theek se dekh leti hoon, ek pal.' : 'Let me look into that properly, one moment.';
  if (tool === 'bank_helpline') return hi ? 'Main bank ki official website dekh leti hoon.' : "Let me check the bank's official website.";
  return hi ? 'Ek second, main check karti hoon.' : 'One moment, let me check.';
}

/**
 * Speaks sentences in order as they are added. Each sentence's audio starts downloading when it is added, so the
 * next one is ready when the current one ends. stop() silences it at once and drops what is queued.
 */
export class SentenceVoice {
  private queue: string[] = [];
  private running = false;
  private gen = 0;
  private idleWaiters: (() => void)[] = [];
  /** Called when the first sentence of the current run starts playing (for time-to-first-word). */
  onStart?: () => void;
  onSpeaking?: (speaking: boolean) => void;

  constructor(private lang: string) {}

  get speaking(): boolean {
    return this.running;
  }

  add(text: string): void {
    const t = text.trim();
    if (!t) return;
    neuralVoice.prefetch(t, this.lang);
    this.queue.push(t);
    if (!this.running) void this.run();
  }

  private async run(): Promise<void> {
    this.running = true;
    this.onSpeaking?.(true);
    const g = this.gen;
    let first = true;
    while (this.queue.length && g === this.gen) {
      const t = this.queue.shift()!;
      if (first) {
        first = false;
        this.onStart?.();
      }
      await speech.speak(t, this.lang);
    }
    if (g !== this.gen) return;
    this.running = false;
    this.onSpeaking?.(false);
    for (const w of this.idleWaiters.splice(0)) w();
  }

  /** Resolves when everything queued has been spoken (or stopped). */
  idle(): Promise<void> {
    return this.running || this.queue.length ? new Promise((ok) => this.idleWaiters.push(ok)) : Promise.resolve();
  }

  stop(): void {
    this.gen++;
    this.queue = [];
    speech.cancelSpeech();
    if (this.running) {
      this.running = false;
      this.onSpeaking?.(false);
    }
    for (const w of this.idleWaiters.splice(0)) w();
  }
}

/**
 * Barge-in: listens to the microphone while Turant speaks and calls onBargeIn when the person talks over it.
 * The threshold adapts: during the first 400 ms of each spoken run it learns how loud Turant's own voice is in the
 * microphone (echo that the browser's echo cancellation did not remove), then fires on sound well above that for
 * 250 ms in a row.
 */
export class BargeIn {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private armedAt = 0;
  private floor = 0;
  private above = 0;
  private active = false;
  /** Last measured level (0..1), for tests and the waveform. */
  level = 0;

  constructor(private onBargeIn: () => void) {}

  /** Open the microphone once per call. false if it cannot (phones: tap the pill to interrupt instead). */
  async open(): Promise<boolean> {
    if (this.stream) return true;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return false;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      const src = this.ctx.createMediaStreamSource(this.stream);
      const an = this.ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      const data = new Float32Array(an.fftSize);
      this.timer = setInterval(() => {
        if (!this.active) return;
        an.getFloatTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += v * v;
        const rms = Math.sqrt(sum / data.length);
        this.level = rms;
        const now = Date.now();
        if (now - this.armedAt < 400) {
          this.floor = Math.max(this.floor * 0.9, rms); // learn Turant's own echo level
          return;
        }
        this.floor = Math.min(Math.max(this.floor, this.floor * 0.995 + rms * 0.005), 0.2);
        const threshold = Math.max(0.035, this.floor * 3);
        this.above = rms > threshold ? this.above + 50 : Math.max(0, this.above - 25);
        if (this.above >= 250) {
          this.active = false;
          this.above = 0;
          this.onBargeIn();
        }
      }, 50);
      return true;
    } catch {
      return false;
    }
  }

  /** Watch for the person talking (while Turant speaks). */
  arm(): void {
    if (!this.stream || this.active) return;
    void this.ctx?.resume();
    this.active = true;
    this.armedAt = Date.now();
    this.floor = 0;
    this.above = 0;
  }

  disarm(): void {
    this.active = false;
    this.above = 0;
  }

  close(): void {
    this.active = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}
