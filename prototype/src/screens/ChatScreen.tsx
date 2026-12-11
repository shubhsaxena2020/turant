// Turant's home when its AI agent is reachable: a voice conversation, like a call with a helper who knows scams and can
// look things up. You speak, Turant answers out loud, and (hands-free) it listens again; tap while it speaks to cut in.
// Your fraud details fill a live report card as you talk: from your own words (the rules extractor) and from the
// agent's notes (the same extractor reading its English restatement). When the agent has read the details back and you
// agree, it opens the complaint. The guided step-by-step flow is one tap away, and is the home when the agent is not.
import { useEffect, useRef, useState } from 'react';
import { type Extraction, type FieldKey } from '../lib/extract';
import { mergeExtraction, pendingQuestions, REQUIRED, type Report } from '../lib/report';
import { currentProfile } from '../lib/account';
import { localReply, requestKind, spokenFacts } from '../lib/conversation';
import { amountDialogue, askedForAmount, candidateAmount, withoutAmountGuesses } from '../lib/amountGuess';
import { askBrain, siteName, type BrainError, type ChatMsg } from '../lib/brain';
import { notesToExtraction } from '../lib/agent';
import { displayValue } from '../lib/outputs';
import { useListen, type Outcome } from '../lib/useListen';
import { speech } from '../lib/speech';
import { headState, reactHead } from '../head/activity';
import { Presence, type PresenceState } from '../components/Presence';
import type { StrKey } from '../i18n/strings';
import type { UI } from '../ui';

const CARD: FieldKey[] = ['amount', 'time', 'scamType', 'bank', 'paymentApp', 'utr', 'suspectUpi', 'suspectPhone'];

export function ChatScreen(props: { ui: UI; report: Report; onChange: (r: Report) => void; onPrepare: () => void; onGuided?: () => void; onCall?: () => void }) {
  const { ui } = props;
  const { t } = ui;
  const mic = useListen();
  const [msgs, setMsgs] = useState<ChatMsg[]>([{ role: 'assistant', content: t('chatHello') }]);
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [handsFree, setHandsFree] = useState(true);
  const [typed, setTyped] = useState('');
  const [typing, setTyping] = useState(!ui.voice);
  const rep = useRef(props.report);
  rep.current = props.report;
  const live = useRef(true);
  // A hands-free listen starts at the end of the preceding async reply. Deliver its result to
  // the current render, which has that reply in history and the current thinking/typing state.
  const lastReply = useRef(t('chatHello'));
  const latestOutcome = useRef(onOutcome);
  latestOutcome.current = onOutcome;

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      speech.cancelSpeech();
      mic.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Scroll to the page bottom: the sticky controls then sit below the last message instead of covering it.
  // (Braces matter: a scroll call must not become the effect's return value.)
  useEffect(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
  }, [msgs, thinking, mic.live]);

  const listen = () => {
    setProblem(null);
    speech.cancelSpeech();
    setSpeaking(false);
    mic.start({ lang: ui.speakLang, silenceMs: 1600, numberAnswer: askedForAmount(lastReply.current), onOutcome: o => latestOutcome.current(o) });
  };

  function onOutcome(o: Outcome) {
    if (o.kind === 'heard') return send(o.text, o.confidence);
    if (o.kind === 'error') {
      if (o.code === 'not-allowed' || o.code === 'audio-capture') setProblem(`${t('micDeniedTitle')}. ${t('micDeniedBody')}`);
      else setProblem(o.code === 'silent' ? t('err_silent') : o.code === 'network' ? t('networkError') : t('noSpeech'));
      setTyping(true);
    }
  }

  /** Write values into the report card. Agent notes win over earlier guesses (they carry corrections), never over your own edits. */
  function apply(ext: Extraction, text: string | null, conf: number, fromAgent: boolean) {
    if (!Object.keys(ext).length) return;
    const r = rep.current;
    const keys = Object.keys(ext) as FieldKey[];
    const m = mergeExtraction(r.fields, ext, {
      source: typing ? 'typed' : 'voice',
      asrConfidence: conf || undefined,
      mode: 'story',
      overwrite: fromAgent ? keys.filter((k) => r.fields[k]?.source !== 'edited') : undefined,
    });
    if (!m.changed.length && !m.conflicts.length) return;
    const next = { ...r, turns: text ? [...r.turns, text] : r.turns, fields: m.fields, conflicts: [...r.conflicts, ...m.conflicts], updatedAt: new Date().toISOString() };
    rep.current = next;
    props.onChange(next);
  }

  /**
   * The person's own words: only confident values, and only when they sound like their own loss (an amount, two or
   * more details, or an answer once the card has started). A question such as "what is the helpline number?" must
   * not start a complaint; the agent's notes cover the rest.
   */
  function captureFields(text: string, conf: number) {
    const { ext, corrected } = spokenFacts(text, ui.speakLang);
    const n = Object.keys(ext).length;
    const started = CARD.some((k) => rep.current.fields[k]);
    if (n && (corrected || ext.amount || n >= 2 || started)) apply(ext, text, conf, corrected);
  }

  async function send(text: string, conf = 0) {
    const said = text.trim();
    if (!said || thinking) return;
    const last = [...msgs].reverse().find(m => m.role === 'assistant')?.content || '';
    const check = amountDialogue(said, last);
    if (check?.confirmed) apply({ amount: { value: candidateAmount, confidence: 1 } }, said, conf, false);
    if (!check) captureFields(said, conf);
    const history: ChatMsg[] = [...msgs, { role: 'user', content: said }];
    setMsgs(history);
    setThinking(true);
    setProblem(null);
    let turn;
    const kind = requestKind(said);
    const q = pendingQuestions(rep.current.fields, rep.current.skipped)[0];
    const next = q ? t(`q_${q}` as StrKey) : 'Would you like to check your complaint?';
    const local = () => ({ reply: { role: 'assistant' as const, content: check ? [check.reply, check.confirmed ? next : ''].filter(Boolean).join(' ') : localReply(said, last, next) }, notes: [], action: undefined });
    if (kind === 'slow') speech.slowDown();
    try {
      // the opening greeting is the app's, not the model's: leave it out of what the model sees
      turn = check || kind === 'repeat' || kind === 'slow' ? local() : await askBrain(withoutAmountGuesses(history.slice(1)), ui.speakLang, rep.current.fields);
    } catch (e) {
      if (!live.current) return;
      const code = e as BrainError;
      if (code === 'busy' || code === 'bad') {
        setThinking(false);
        setProblem(t(code === 'busy' ? 'chatBusy' : 'chatBad'));
        return;
      }
      turn = local();
    }
    if (!live.current) return;
    if (turn.notes.length) apply(notesToExtraction(turn.notes), null, 0, true);
    setThinking(false);
    lastReply.current = turn.reply.content;
    setMsgs([...history, turn.reply]);
    const ready = REQUIRED.every((k) => rep.current.fields[k]);
    if (!ui.quiet && currentProfile()?.voice_on !== false) {
      setSpeaking(true);
      await speech.speak(turn.reply.content, ui.speakLang);
      if (!live.current) return;
      setSpeaking(false);
    }
    // the agent opens the complaint once you agreed the details are right (and only if they really are all there)
    if (turn.action === 'prepare' && ready) return props.onPrepare();
    if (handsFree && ui.voice && !typing && live.current) listen();
  }

  useEffect(() => {
    if (ui.voice) return;
    headState.thinking=thinking;
    return () => {headState.thinking=false;};
  },[ui.voice,thinking]);
  useEffect(() => { if (problem) reactHead('error'); },[problem]);
  const onPresence = () => {
    if (mic.listening) return mic.stop();
    // tap while Turant speaks: it stops and listens to you straight away
    if (!thinking) listen();
  };

  const state: PresenceState = mic.listening ? 'listening' : thinking || mic.transcribing ? 'thinking' : speaking ? 'speaking' : ui.voice ? 'idle' : 'off';
  const label = mic.listening ? t('state_listening') : mic.transcribing ? t('state_transcribing') : thinking ? t('state_thinking') : speaking ? t('chatTapToTalk') : t('state_idle');
  const known = CARD.filter((k) => props.report.fields[k]);
  const missing = REQUIRED.filter((k) => !props.report.fields[k]);

  return (
    <div className="flex flex-1 flex-col" data-testid="chat">
      <main className="flex-1 px-5 pb-2 pt-6">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">{t('chatEyebrow')}</p>
          {props.onCall && ui.voice ? (
            <button className="btn-main !w-auto shrink-0 !px-4 !py-2 text-sm" onClick={props.onCall} data-testid="open-call">
              Call Turant
            </button>
          ) : null}
        </div>
        <p className="mt-2 text-sm text-ink/70">{t('chatPrivacy')}</p>
        <div className="mt-5 flex flex-col gap-3" aria-live="polite">
          {msgs.map((m, i) =>
            m.role === 'assistant' ? (
              <div key={i} className="panel max-w-[92%] self-start px-4 py-3" data-testid="chat-turant">
                <p className="whitespace-pre-line break-words">{m.content}</p>
                {m.sources?.length ? (
                  <p className="mt-2 text-sm text-ink/60">
                    {t('chatSources')} {[...new Set(m.sources.map((s) => siteName(s.url)).filter(Boolean))].join(', ')}
                  </p>
                ) : null}
              </div>
            ) : (
              <div key={i} className="max-w-[88%] self-end rounded-[12px] border-[1.6px] border-ink px-4 py-3" data-testid="chat-you">
                <span className="sr-only">{t('chatYou')}: </span>
                <p className="whitespace-pre-line break-words">{m.content}</p>
              </div>
            ),
          )}
          {mic.listening && mic.live ? <p className="max-w-[88%] self-end px-4 text-ink/60">{mic.live}</p> : null}
          {thinking ? <p className="self-start px-4 text-ink/60">{t('state_thinking')}</p> : null}
        </div>
        {problem ? <p className="notice mt-4">{problem}</p> : null}
      </main>

      <div className="action-zone">
        {known.length ? (
          <section className="panel mb-3 px-3 py-2" aria-label={t('chatCard')} data-testid="chat-card">
            {/* compact: the card sits in the sticky controls, so the conversation keeps most of a phone screen */}
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted">{t('chatCard')}</p>
                <p className="break-words text-base font-medium leading-snug">
                  {known.map((k, i) => (
                    <span key={k} data-testid={`card-${k}`}>
                      {i ? ' · ' : ''}
                      <span className="sr-only">{t(`f_${k}` as StrKey)}: </span>
                      {displayValue(k, props.report.fields, ui.lang)}
                    </span>
                  ))}
                </p>
                {missing.length ? <p className="mt-0.5 text-sm text-ink/60">{t('chatCardMissing', { list: missing.map((k) => t(`f_${k}` as StrKey)).join(', ') })}</p> : null}
              </div>
              <button className={`${missing.length ? 'btn-line' : 'btn-main'} !w-auto shrink-0 !px-3 !py-2 text-sm`} onClick={props.onPrepare} data-testid="chat-prepare">
                {missing.length ? t('chatCardCheck') : t('chatPrepareShort')}
              </button>
            </div>
          </section>
        ) : null}
        {typing ? (
          <form
            className="mb-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const v = typed;
              setTyped('');
              void send(v);
            }}
          >
            <input className="line-input" value={typed} maxLength={1500} onChange={(e) => setTyped(e.target.value)} placeholder={t('typeHere')} aria-label={t('typeHere')} data-testid="chat-typed" />
            <button className="btn-line !w-auto shrink-0" type="submit" disabled={!typed.trim() || thinking} data-testid="chat-send">
              {t('send')}
            </button>
          </form>
        ) : null}
        <div className="flex flex-col items-center gap-2">
          {ui.voice ? <Presence state={state} bars={mic.bars} tooLow={mic.tooLow} label={label} onPress={onPresence} testId="chat-mic" small /> : null}
          <div className="flex flex-wrap items-center justify-center gap-x-5 text-sm">
            {ui.voice ? (
              <label className="inline-flex min-h-[2.75rem] cursor-pointer items-center text-ink/70">
                <input type="checkbox" className="mr-2" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} />
                {t('chatHandsFree')}
              </label>
            ) : null}
            {ui.voice ? (
              <button className="link-quiet" onClick={() => setTyping((v) => !v)}>
                {t('typeInstead')}
              </button>
            ) : null}
            {props.onGuided ? (
              <button className="link-quiet" onClick={props.onGuided} data-testid="open-guided">
                {t('chatGuided')}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
