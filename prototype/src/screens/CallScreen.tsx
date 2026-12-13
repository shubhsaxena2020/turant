// "Call Turant": a hands-free voice call with the agent. One tap starts it; Turant greets you, listens, answers out
// loud while its reply is still being written, looks things up (web search, deep research, a bank's official
// helpline), fills your fraud report as you talk, and listens again. Talk over it (or tap the bar) to interrupt.
// Text on screen is plain: what you said, what Turant said, its sources, and any script it prepared for you.
import { sttContext } from '../lib/whisper';
import { useEffect, useRef, useState } from 'react';
import { type FieldKey } from '../lib/extract';
import { pendingQuestions, REQUIRED } from '../lib/report';
import { applyHeard, localReply, requestKind } from '../lib/conversation';
import { speech } from '../lib/speech';
import { t as tr, type StrKey } from '../i18n/strings';
import { brainAvailable, siteName } from '../lib/brain';
import { turnProposals } from '../lib/actionProposals';
import { useActionCards, type ActionCardProps } from '../components/actions/useActionCards';
import { useMission } from '../components/MissionController';
import { amountDialogue, askedForAmount, confirmedAmountReport, withoutAmountGuesses } from '../lib/amountGuess';
import { buildCallSummary, displayValue } from '../lib/outputs';
import { useListen, type Outcome } from '../lib/useListen';
import { BargeIn, SentenceVoice, ackFor, fillerFor, streamCall, type CallError, type CallEvent } from '../lib/call';
import { currentProfile } from '../lib/account';
import { neuralVoice } from '../lib/voice';
import { ModelIcon } from '../head/ModelIcon';
import { reactHead } from '../head/activity';
import { Sheet } from '../components/Sheet';
import { VoiceSettings } from '../components/VoiceSettings';
import { voicesFor } from '../lib/voiceChoice';
import { Presence, type PresenceState } from '../components/Presence';
import { CopyButton } from '../components/CopyButton';
import type { UI } from '../ui';

const CARD: FieldKey[] = ['amount', 'time', 'scamType', 'bank', 'paymentApp', 'utr', 'suspectUpi', 'suspectPhone'];
const MISSING_NAME: Record<string, string> = { amount: 'amount', time: 'when', scamType: 'type of scam', bank: 'bank' };
const TOOL_STATUS: Record<string, string> = { web_search: 'Searching the web', deep_research: 'Researching', bank_helpline: 'Bank contact guidance' };

interface Line {
  who: 'you' | 'turant';
  text: string;
  sources?: { title: string; url: string }[];
  interrupted?: boolean;
}

/** Timings the end-to-end test reads: ms from the end of your turn to Turant's first spoken word. */
declare global {
  interface Window {
    __turantCall?: { turns: { said: string; at: number; firstWordMs: number | null; answerAudioMs?: number | null; firstAnswerMs: number | null; acked: boolean; tools: string[]; usedTools: string[]; totalMs: number | null; reply: string }[] };
  }
}

export function CallScreen(props: ActionCardProps & { ui: UI; onPrepare: () => void; onEnd: () => void }) {
  const mission = useMission();
  const missionRef = useRef(mission);
  missionRef.current = mission;
  const { ui } = props;
  const mic = useListen();
  const [settings, setSettings] = useState(false);
  const settingsOpen = useRef(false);
  const { offer, cards: actionCards, reset } = useActionCards(props, ui.speakLang);
  const [inCall, setInCall] = useState(false);
  const [canTalkOver, setCanTalkOver] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [cards, setCards] = useState<{ title: string; text: string }[]>([]);
  const [status, setStatus] = useState<'idle' | 'thinking' | 'tool' | 'speaking'>('idle');
  const [toolName, setToolName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const rep = useRef(props.report);
  rep.current = props.report;
  const live = useRef(true);
  const call = useRef(false);
  const history = useRef<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const voice = useRef<SentenceVoice | null>(null);
  const barge = useRef<BargeIn | null>(null);
  const turnAbort = useRef<AbortController | null>(null);
  const interrupted = useRef(false);
  /** The current turn; an older turn still streaming (after a barge-in) may only add its report notes. */
  const turnId = useRef(0);
  /** What the turn in flight has said so far (goes into the history if the person cuts in). */
  const inflight = useRef<{ spoken: string } | null>(null);

  useEffect(() => {
    live.current = true;
    window.__turantCall = { turns: [] };
    return () => {
      live.current = false;
      endCall(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
  }, [lines, cards]);

  /** silenceMs: a pause this long ends the person's turn. Longer after a barge-in: people say "wait, stop", pause, then ask. */
  function listen(silenceMs = 1000) {
    if (!call.current || !live.current || settingsOpen.current) return;
    barge.current?.disarm();
    setStatus('idle');
    const last = history.current[history.current.length - 1];
    const valid = missionRef.current?.capture();
    mic.start({ lang: ui.speakLang, silenceMs, smartPause: true,
      numberAnswer: last?.role === 'assistant' && askedForAmount(last.content), onOutcome: o => {
        if (!valid || valid()) onOutcome(o);
        else setProblem('The case changed. Tap to repeat your request.');
      } });
  }

  function onOutcome(o: Outcome) {
    if (!call.current) return;
    if (o.kind === 'heard') {
      return void turn(o.text);
    }
    if (o.kind === 'error' && (o.code === 'not-allowed' || o.code === 'audio-capture')) {
      setProblem('Turant needs the microphone for a call. Allow it in the browser and start the call again.');
      return endCall();
    }
    if (o.kind === 'error' && ['model', 'network', 'unsupported', 'no-words'].includes(o.code)) {
      setProblem('Turant could not transcribe that. Tap to try again, or go back to type your report.');
      setStatus('idle');
      return;
    }
    setProblem('Still there? Tap the bar and talk when you are ready.');
    setStatus('idle');
  }

  async function turn(text: string) {
    const said = text.trim();
    if (!said || !call.current || settingsOpen.current) return;
    interrupted.current = false;
    ui.session?.turn(ui.speakLang);
    const me = ++turnId.current;
    const mine = () => me === turnId.current;
    const controller = missionRef.current;
    if (controller?.enabled) reset();
    const handled = controller?.hear(said);
    if (handled) {
      const content = await handled;
      if (!mine() || !call.current || !live.current || interrupted.current) return;
      ui.session?.result('Assistant replied');
      setLines(lines => [...lines, { who: 'you', text: said }, { who: 'turant', text: content }]);
      setStatus('speaking');
      const v = voice.current!;
      v.add(content);
      if (v.speaking) barge.current?.arm();
      await v.idle();
      if (mine() && call.current && live.current && !interrupted.current) listen();
      return;
    }
    const valid = controller?.capture();
    setProblem(null);
    // cut in on the previous answer: what Turant had said so far is part of the conversation
    if (inflight.current?.spoken) history.current = [...history.current, { role: 'assistant', content: inflight.current.spoken }];
    const previous = [...history.current].reverse().find(m => m.role === 'assistant')?.content ?? voicesFor('en-IN')!.greeting;
    const check = controller?.enabled ? null : amountDialogue(said, previous);
    if (check?.confirmed) {
      rep.current = confirmedAmountReport(rep.current, said, 'voice');
      props.onChange(rep.current);
    } else if (!controller?.enabled) {
      const heard = applyHeard(rep.current, said, ui.speakLang, 'voice');
      if (heard !== rep.current) {
        rep.current = heard;
        props.onChange(heard);
      }
    }
    const flight = { spoken: '' };
    inflight.current = flight;
    const userMessage = { role: 'user' as const, content: said };
    const userLine: Line = { who: 'you', text: said };
    const before = rep.current.fields;
    history.current = [...history.current, userMessage];
    setLines((l) => [...l, userLine, { who: 'turant', text: '' }]);
    setStatus('thinking');
    const t0 = performance.now();
    const metric = { said, at: t0, firstWordMs: null as number | null, answerAudioMs: null as number | null, firstAnswerMs: null as number | null, acked: false, tools: [] as string[], usedTools: [] as string[], totalMs: null as number | null, reply: '' };
    if (!controller?.enabled) window.__turantCall?.turns.push(metric);
    const v = voice.current!;
    // time to the first audible word: the audio element (or device voice) actually starting, not the text arriving
    const onVoiceStart = (event: Event) => {
      // profiling: the first sentence of the answer itself starting to play (after the "Okay." if one was said)
      if ((event as CustomEvent<string>).detail !== ackFor(ui.speakLang) && metric.answerAudioMs == null) metric.answerAudioMs = Math.round(performance.now() - t0);
      if (metric.firstWordMs === null) {
        metric.firstWordMs = Math.round(performance.now() - t0);
        console.info('[turant-call] first word ms', metric.firstWordMs);
      }
    };
    window.addEventListener('turant-voice-start', onVoiceStart);
    // a short "Okay." as soon as the turn ends, so the person knows they were heard (audio fetched at call start); the
    // answer follows it. (It used to wait 1.2 s for an answer first; almost none came that fast.)
    metric.acked = true; // a tool filler may still follow ("Okay. One moment, let me check.")
    v.add(ackFor(ui.speakLang));
    // barge-in arms on the same schedule as before: 1.2 s in if nothing else has been said yet
    const ack = setTimeout(() => {
      if (!saidAnything && !interrupted.current && call.current) barge.current?.arm(); // from here on, talking (even in the pause before the answer) interrupts
    }, 1200);
    let spoken = '';
    let saidAnything = false;
    const kind = requestKind(said);
    if (kind === 'slow') speech.slowDown();
    const q = pendingQuestions(rep.current.fields, rep.current.skipped)[0];
    const local = () => localReply(said, previous, q ? ui.t(`q_${q}` as StrKey) : 'Would you like to check your complaint?');
    let done: Extract<CallEvent, { t: 'done' }> | null = null;
    const ctl = new AbortController();
    turnAbort.current = ctl;
    const setTurantLine = (patch: Partial<Line>) =>
      setLines((l) => {
        const c = [...l];
        const i = c.length - 1;
        if (c[i]?.who === 'turant') c[i] = { ...c[i], ...patch };
        return c;
      });
    const onEvent = (e: CallEvent) => {
      if (!call.current) return;
      if (controller?.enabled && (valid && !valid() || !mine() || interrupted.current || e.t === 'heard')) return;
      if (e.t === 'heard') {
        // Identity also distinguishes repeated utterances, retries and previous calls.
        if (!history.current.includes(userMessage)) return;
        history.current = history.current.map(m => m === userMessage ? { ...m, content: e.text } : m);
        setLines(lines => lines.map(line => line === userLine ? { ...line, text: e.text } : line));
        const repaired = applyHeard(rep.current, e.text, ui.speakLang, 'voice', mine() ? rep.current.fields : before);
        if (repaired !== rep.current) {
          rep.current = repaired;
          props.onChange(repaired);
        }
        return;
      }
      if (!mine() || interrupted.current) return;
      if (e.t === 'say') {
        ui.session?.result('Assistant replied');
        if (metric.firstAnswerMs === null) metric.firstAnswerMs = Math.round(performance.now() - t0); // text arrived (before its audio)
        spoken = (spoken + ' ' + e.text).trim();
        flight.spoken = spoken;
        setTurantLine({ text: spoken });
        if (!interrupted.current) {
          saidAnything = true;
          v.add(e.text);
          barge.current?.arm();
          setStatus('speaking');
        }
      } else if (e.t === 'tool') {
        metric.tools.push(e.name);
        setToolName(e.name);
        setStatus('tool');
        // the model said nothing before the tool: Turant fills the pause itself
        if (!e.said && !saidAnything && !interrupted.current) {
          saidAnything = true;
          v.add(fillerFor(e.name, ui.speakLang));
          barge.current?.arm();
        }
      } else if (e.t === 'card') {
        ui.session?.result('Call note created');
        setCards((c) => [...c.filter((x) => x.title !== e.title), { title: e.title, text: e.text }]);
      } else if (e.t === 'done') {
        if (e.reply || spoken) ui.session?.result('Assistant replied');
        done = e;
        metric.usedTools = e.tools;
        metric.reply = e.reply;
        setTurantLine({ text: e.reply || spoken, sources: e.sources });
        const words = withoutAmountGuesses(history.current).filter(m => m.role === 'user').map(m => m.content);
        if (mine() && !interrupted.current) controller?.rememberNotes(e.notes, words, 'voice');
        offer(turnProposals(e), words, 'voice');
      } else if (e.t === 'error') {
        setProblem('The assistant lost its connection during this reply. You can try the question again.');
      }
    };
    try {
      if (check) onEvent({ t: 'say', text: check.reply + (check.confirmed && q ? ' ' + ui.t(`q_${q}` as StrKey) : '') });
      else if (kind === 'repeat' || kind === 'slow') onEvent({ t: 'say', text: local() });
      else await streamCall(withoutAmountGuesses(history.current), ui.speakLang, rep.current.fields, onEvent, ctl.signal, undefined, undefined, controller?.projection);
    } catch (err) {
      if (!call.current || !live.current || !mine() || interrupted.current) return;
      const code = err as CallError;
      // the call keeps listening after this, so a dropped request (about 1 in 20 between Vercel and the brain) asks them to repeat
      const msg = code === 'busy' ? ui.t('chatBusy') : code === 'bad' ? ui.t('chatBad') : local();
      spoken = msg;
      setTurantLine({ text: msg });
      v.add(msg);
      if (v.speaking) barge.current?.arm();
    } finally {
      clearTimeout(ack);
      void v.idle().then(() => window.removeEventListener('turant-voice-start', onVoiceStart));
    }
    metric.totalMs = Math.round(performance.now() - t0);
    if (!mine()) return; // the person already moved on
    inflight.current = null;
    const reply = (done as Extract<CallEvent, { t: 'done' }> | null)?.reply || spoken;
    if (reply) history.current = [...history.current, { role: 'assistant', content: reply }];
    sttContext.question = reply?.match(/[^.!?।]*[?？]/gu)?.pop()?.trim() ?? '';
    if (interrupted.current) return; // barge-in already handed the turn back to the person
    await v.idle();
    if (!mine() || !call.current || !live.current || interrupted.current) return;
    barge.current?.disarm();
    listen();
  }

  /** The person talked over Turant (or tapped): stop speaking now and listen. The reply keeps streaming silently. */
  function interrupt() {
    missionRef.current?.cancel();
    if (missionRef.current?.enabled) reset();
    if (!call.current || interrupted.current) return;
    interrupted.current = true;
    voice.current?.stop();
    barge.current?.disarm();
    setLines((l) => {
      const c = [...l];
      const i = c.length - 1;
      if (c[i]?.who === 'turant') c[i] = { ...c[i], interrupted: true };
      return c;
    });
    console.info('[turant-call] barge-in');
    listen(1800);
  }

  async function startCall() {
    setProblem(null);
    if (call.current) return;
    call.current = true;
    const voiceEnabled = currentProfile()?.voice_on !== false;
    if (voiceEnabled) void neuralVoice.unlock();
    if (!await brainAvailable(true) || !live.current || !call.current) {
      call.current = false;
      return;
    }
    setInCall(true);
    ui.session?.begin('Call');
    ui.session?.language(ui.speakLang);
    sttContext.question = '';
    interrupted.current = false;
    history.current = [];
    voice.current?.stop();
    const v = new SentenceVoice(ui.speakLang);
    v.onSpeaking = (s) => live.current && call.current && setStatus((st) => (s ? 'speaking' : st === 'speaking' ? 'thinking' : st));
    voice.current = v;
    const monitor = new BargeIn(() => interrupt());
    barge.current = monitor;
    const monitorReady = await monitor.open();
    if (!call.current || !live.current || voice.current !== v) { monitor.close(); return; }
    setCanTalkOver(monitorReady);
    if (settingsOpen.current) return;
    if (voiceEnabled) {
      neuralVoice.prefetch(ackFor(ui.speakLang), ui.speakLang);
      const next = pendingQuestions(rep.current.fields, rep.current.skipped)[0];
      if (next) neuralVoice.prefetch(tr(ui.speakLang, `q_${next}` as StrKey), ui.speakLang);
    }
    const hello = voicesFor(ui.speakLang)!.greeting;
    setLines([{ who: 'turant', text: voicesFor('en-IN')!.greeting }]);
    history.current = [];
    v.add(hello);
    if (voiceEnabled && monitorReady) monitor.arm();
    setStatus('speaking');
    await v.idle();
    if (voice.current === v && !interrupted.current) listen();
  }

  function openSettings() {
    settingsOpen.current = true;
    if (call.current) {
      interrupted.current = true;
      turnId.current++;
      turnAbort.current?.abort();
      inflight.current = null;
      barge.current?.disarm();
      voice.current?.stop();
      mic.abort();
    }
    setSettings(true);
  }
  function closeSettings() {
    settingsOpen.current = false;
    setSettings(false);
    if (call.current) { interrupted.current = false; listen(); }
  }

  function endCall(update = true) {
    if (call.current) ui.session?.end();
    call.current = false;
    turnId.current++;
    inflight.current = null;
    turnAbort.current?.abort();
    voice.current?.stop();
    barge.current?.close();
    barge.current = null;
    mic.abort();
    if (update && live.current) {
      setInCall(false);
      setStatus('idle');
    }
  }

  /** The shareable summary card (what was noted, the 1930 script, next steps), built on the phone from the report. */
  function showSummary() {
    const title = 'Call summary';
    const text = buildCallSummary(props.report, ui.lang, new Date());
    ui.session?.result('Call summary created');
    setCards((c) => [...c.filter((x) => x.title !== title), { title, text }]);
  }

  useEffect(() => { if (problem) reactHead('error'); }, [problem]);
  const onPresence = () => {
    if (!inCall) return void startCall();
    if (mic.listening) return mic.stop();
    if (status === 'speaking' || voice.current?.speaking) return interrupt();
    if (status === 'idle' && !mic.transcribing) return listen();
  };

  const state: PresenceState = !inCall ? 'idle' : mic.listening ? 'listening' : status === 'speaking' ? 'speaking' : status === 'idle' && !mic.transcribing ? 'idle' : 'thinking';
  const label = !inCall
    ? 'Call Turant'
    : mic.listening
      ? 'Listening'
      : mic.transcribing
        ? 'Writing down what you said'
        : status === 'tool'
          ? `${TOOL_STATUS[toolName] ?? 'Checking'}…`
          : status === 'thinking'
            ? 'Thinking'
            : status === 'speaking'
              ? (canTalkOver ? 'Speaking · talk or tap to interrupt' : 'Speaking · tap to interrupt')
              : 'Tap to talk';
  const known = CARD.filter((k) => props.report.fields[k]);
  const missing = REQUIRED.filter((k) => !props.report.fields[k]);

  return (
    <div className="flex flex-1 flex-col" data-testid="call" data-status={inCall ? status : 'ready'}>
      <main className="flex-1 px-5 pb-2 pt-6">
        <div className="chat-intro"><ModelIcon name="phone"/><h1>Call Turant</h1>
          <button className="link-quiet" onClick={openSettings}>Voice settings</button></div>
        {settings && <Sheet title="Voice settings" closeLabel="Close" onClose={closeSettings}><VoiceSettings lang={ui.speakLang} /></Sheet>}
        {!inCall && <button className="link-quiet speak-lang" onClick={ui.onSpeakLang}>Change speech languages</button>}
        {!inCall && !lines.length ? (
          <p className="mt-3 text-lg leading-snug">A hands-free voice call. Tell Turant what happened, ask about a scam, or ask anything: it can search the web, find your bank's official fraud number and write your complaint while you talk.</p>
        ) : null}
        <p className="mt-2 text-sm text-ink/60">The call goes to Turant's AI assistant on our server. Never say an OTP, PIN or password.</p>
        <div className="mt-5 flex flex-col gap-4" aria-live="polite" data-testid="call-transcript">
          {lines.map((l, i) =>
            l.text ? (
              <div key={i} data-testid={l.who === 'you' ? 'call-you' : 'call-turant'}>
                <p className="text-sm text-ink/55">{l.who === 'you' ? 'You' : 'Turant'}</p>
                <p className={`whitespace-pre-line break-words ${l.who === 'you' ? 'text-ink/80' : 'text-lg leading-snug'}`}>
                  {l.text}
                  {l.interrupted ? <span className="text-ink/45"> (interrupted)</span> : null}
                </p>
                {l.sources?.length ? (
                  <p className="mt-1 text-sm text-ink/55" data-testid="call-sources">
                    Sources: {[...new Set(l.sources.map((s) => siteName(s.url)).filter(Boolean))].join(', ')}
                  </p>
                ) : null}
              </div>
            ) : null,
          )}
          {mic.listening && mic.live ? <p className="text-ink/55">{mic.live}</p> : null}
          {cards.map((c) => (
            <section key={c.title} data-testid="call-card" aria-label={c.title}>
              <p className="text-sm font-medium text-ink/70">{c.title}</p>
              <p className="mt-1 whitespace-pre-line break-words">{c.text}</p>
              <div className="mt-1 flex gap-5">
                <CopyButton text={c.text} label="Copy" doneLabel="Copied" variant="link" />
                {typeof navigator !== 'undefined' && 'share' in navigator ? (
                  <button className="link-quiet" onClick={() => void navigator.share({ text: c.text }).catch(() => undefined)} data-testid="call-share">
                    Share
                  </button>
                ) : null}
              </div>
            </section>
          ))}
        </div>
        {actionCards}
        {problem ? <p className="notice mt-4">{problem}</p> : null}
      </main>

      <div className="action-zone">
        {known.length ? (
          <p className="mb-3 text-base" data-testid="call-report">
            <span className="text-ink/60">Your report: </span>
            {known.map((k, i) => (
              <span key={k} data-testid={`card-${k}`}>
                {i ? ' · ' : ''}
                {displayValue(k, props.report.fields, ui.lang)}
              </span>
            ))}
            {missing.length ? <span className="text-ink/55"> (missing: {missing.map((k) => MISSING_NAME[k]).join(', ')})</span> : null}{' '}
            <button
              className="link-quiet"
              onClick={() => {
                endCall();
                props.onPrepare();
              }}
              data-testid="call-prepare"
            >
              Check complaint
            </button>{' '}
            <button className="link-quiet" onClick={showSummary} data-testid="call-summary">
              Summary
            </button>
          </p>
        ) : null}
        <div className="flex flex-col items-center gap-2">
          <Presence state={state} bars={mic.bars} tooLow={mic.tooLow} label={label} hint={mic.listening ? 'Tap when finished' : undefined} onPress={onPresence} testId="call-mic" />
          <div className="flex flex-wrap items-center justify-center gap-x-5 text-sm">
            {inCall ? (
              <button
                className="link-quiet"
                onClick={() => {
                  if (known.length) showSummary();
                  endCall();
                }}
                data-testid="call-end"
              >
                End call
              </button>
            ) : null}
            <button
              className="link-quiet"
              onClick={() => {
                endCall();
                props.onEnd();
              }}
            >
              Back to chat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
