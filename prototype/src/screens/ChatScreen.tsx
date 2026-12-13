// Turant's home when its AI agent is reachable: a voice conversation, like a call with a helper who knows scams and can
// look things up. You speak, Turant answers out loud, and (hands-free) it listens again; tap while it speaks to cut in.
// Report details and actions are offered on cards for the person to review and confirm. The guided step-by-step flow is one tap away, and is the home when the agent is not.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { type FieldKey } from '../lib/extract';
import { pendingQuestions, REQUIRED } from '../lib/report';
import { applyHeard, localReply, requestKind } from '../lib/conversation';
import { currentProfile } from '../lib/account';
import { KeyboardIcon, MicIcon, PhoneIcon } from '../components/icons';
import { ConversationOptions } from '../components/ConversationOptions';
import { amountDialogue, askedForAmount, confirmedAmountReport, withoutAmountGuesses } from '../lib/amountGuess';
import { askBrain, siteName, type BrainError, type BrainTurn, type ChatMsg } from '../lib/brain';
import { useActionCards, type ActionCardProps } from '../components/actions/useActionCards';
import { useMission } from '../components/MissionController';
import { displayValue } from '../lib/outputs';
import { useListen, type Outcome } from '../lib/useListen';
import { speech } from '../lib/speech';
import { headState, reactHead } from '../head/activity';
import { Presence, type PresenceState } from '../components/Presence';
import type { StrKey } from '../i18n/strings';
import type { UI } from '../ui';

const CARD: FieldKey[] = ['amount', 'time', 'scamType', 'bank', 'paymentApp', 'utr', 'suspectUpi', 'suspectPhone'];

export function ChatScreen(props: ActionCardProps & { ui: UI; resources: ReactNode; onPrepare: () => void; onGuided?: () => void; onCall?: () => void }) {
  const { ui } = props;
  const mission = useMission();
  const { t } = ui;
  const mic = useListen();
  const { offer, cards, reset } = useActionCards(props, ui.speakLang);
  const [msgs, setMsgs] = useState<ChatMsg[]>([{ role: 'assistant', content: t('chatHello') }]);
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [handsFree, setHandsFree] = useState(true);
  const [typed, setTyped] = useState('');
  const [typing, setTyping] = useState(!ui.voice);
  const input = useRef<HTMLInputElement>(null);
  const textMode = typing || !ui.voice;
  const resumeListening = useRef(false);
  resumeListening.current = handsFree && ui.voice && !typing;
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
  const chat = useRef<HTMLDivElement>(null);
  const followNewest = useRef(true);
  const hasTurns = useRef(false);
  hasTurns.current = msgs.length > 1 || !!mic.live || thinking;
  useLayoutEffect(() => {
    const column = chat.current;
    const area = column?.closest('.layout');
    if (!column || !area) return;
    const onScroll = () => {
      followNewest.current = area.scrollHeight - area.clientHeight - area.scrollTop < 8;
    };
    area.addEventListener('scroll', onScroll, { passive: true });
    const resize = new ResizeObserver(() => {
      if (followNewest.current && hasTurns.current) area.scrollTop = area.scrollHeight;
    });
    resize.observe(column);
    resize.observe(area);
    return () => {
      resize.disconnect();
      area.removeEventListener('scroll', onScroll);
    };
  }, []);
  useLayoutEffect(() => {
    const area = chat.current?.closest('.layout');
    if (area && followNewest.current && hasTurns.current) area.scrollTop = area.scrollHeight;
  }, [msgs, thinking, mic.live, problem]);

  const listen = () => {
    setProblem(null);
    speech.cancelSpeech();
    setSpeaking(false);
    const valid = mission?.capture();
    mic.start({ lang: ui.speakLang, silenceMs: 1600, numberAnswer: askedForAmount(lastReply.current), onOutcome: o => {
      if (!valid || valid()) latestOutcome.current(o);
    }, conversation: true });
  };

  function onOutcome(o: Outcome) {
    if (o.kind === 'heard') return send(o.text, 'voice');
    if (o.kind === 'error') {
      if (o.code === 'not-allowed' || o.code === 'audio-capture') setProblem(`${t('micDeniedTitle')}. ${t('micDeniedBody')}`);
      else setProblem(o.code === 'silent' ? t('err_silent') : o.code === 'network' ? t('networkError') : t('noSpeech'));
      setTyping(true);
    }
  }

  async function send(text: string, source: 'typed' | 'voice' = 'typed') {
    const said = text.trim();
    if (!said || thinking) return;
    ui.session?.turn(ui.speakLang);
    if (mission?.enabled) reset();
    const handled = mission?.hear(said, source);
    if (handled) {
      setThinking(true);
      const content = await handled;
      if (!live.current) return;
      ui.session?.result('Assistant replied');
      setThinking(false);
      setMsgs(list => [...list, { role: 'user', content: said }, { role: 'assistant', content }]);
      lastReply.current = content;
      if (!ui.quiet) await ui.say(() => content, true);
      if (live.current && resumeListening.current) listen();
      return;
    }
    const valid = mission?.capture();
    const last = [...msgs].reverse().find(m => m.role === 'assistant')?.content || '';
    const check = mission?.enabled ? null : amountDialogue(said, last);
    if (check?.confirmed) {
      rep.current = confirmedAmountReport(rep.current, said, source);
      props.onChange(rep.current);
    }
    let history: ChatMsg[] = [...msgs, { role: 'user', content: said }];
    setMsgs(history);
    setThinking(true);
    setProblem(null);
    let turn;
    const kind = requestKind(said);
    const q = pendingQuestions(rep.current.fields, rep.current.skipped)[0];
    const next = q ? t(`q_${q}` as StrKey) : 'Would you like to check your complaint?';
    const local = (): BrainTurn => ({ reply: { role: 'assistant', content: check ? [check.reply, check.confirmed ? next : ''].filter(Boolean).join(' ') : localReply(said, last, next) }, proposals: [], notes: [] });
    if (kind === 'slow') speech.slowDown();
    try {
      // the opening greeting is the app's, not the model's: leave it out of what the model sees
      turn = check || kind === 'repeat' || kind === 'slow' ? local() : await askBrain(withoutAmountGuesses(history.slice(1)), ui.speakLang, rep.current.fields, mission?.projection);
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
    if (valid && !valid()) { setThinking(false); return; }
    if (turn.heard && !mission?.enabled) {
      history = [...msgs, { role: 'user', content: turn.heard }];
      const repaired = applyHeard(rep.current, turn.heard, ui.speakLang, source);
      if (repaired !== rep.current) {
        rep.current = repaired;
        props.onChange(repaired);
      }
    }
    const words = withoutAmountGuesses(history).filter(m => m.role === 'user').map(m => m.content);
    mission?.rememberNotes(turn.notes, words, source);
    offer(turn.proposals, words, source);
    setThinking(false);
    lastReply.current = turn.reply.content;
    ui.session?.result('Assistant replied');
    setMsgs([...history, turn.reply]);
    if (!ui.quiet && currentProfile()?.voice_on !== false) {
      setSpeaking(true);
      await speech.speak(turn.reply.content, ui.speakLang);
      if (!live.current) return;
      setSpeaking(false);
    }
    if (live.current && resumeListening.current) listen();
  }

  useEffect(() => {
    if (ui.voice && !typing) return;
    headState.thinking=thinking;
    headState.speaking=speaking;
    return () => {headState.thinking=false; headState.speaking=false;};
  },[ui.voice,typing,thinking,speaking]);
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
    <div className="flex flex-1 flex-col" data-testid="chat" ref={chat}>
      <main className="flex-1 px-5 pb-2 pt-6">
        <div className="chat-intro">
          <img src="/head/mode-0.webp" className="assistant-portrait" alt="" />
          <h1>{t('chatEyebrow')}</h1>
          {props.onCall && ui.voice ? (
            <button className="voice-shortcut" onClick={props.onCall} data-testid="open-call">
              <PhoneIcon className="nav-icon" />Call Turant
            </button>
          ) : null}
        </div>
        <p className="chat-privacy">{t('chatPrivacy')}</p>
        <div className="chat-messages flex flex-col" role="log" aria-label="Conversation" aria-live="polite">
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
        {cards}
        {problem ? <p className="notice mt-4">{problem}</p> : null}
        {known.length ? (
          <section className="panel mb-3 px-3 py-2" aria-label={t('chatCard')} data-testid="chat-card">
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
      </main>

      <div className="conversation-composer">
        {textMode ? (
          <form
            className="conversation-entry"
            onSubmit={(e) => {
              e.preventDefault();
              const v = typed;
              setTyped('');
              void send(v);
            }}
          >
            <input ref={input} className="line-input" value={typed} maxLength={1500} onChange={(e) => setTyped(e.target.value)} placeholder={t('typeHere')} aria-label={t('typeHere')} data-testid="chat-typed" />
            <button className="btn-line !w-auto shrink-0" type="submit" disabled={!typed.trim() || thinking} data-testid="chat-send">
              {t('send')}
            </button>
          </form>
        ) : <Presence state={state} bars={mic.bars} tooLow={mic.tooLow} label={label} onPress={onPresence} testId="chat-mic" inlineStatus />}
        {ui.voice && <button className="conversation-switch" aria-label={typing ? 'Use microphone' : t('typeInstead')}
          title={typing ? 'Use microphone' : t('typeInstead')} onClick={() => {
            if (!typing) {
              mic.abort();
              speech.cancelSpeech();
              requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
            }
            setTyping(!typing);
          }}>
          {typing ? <MicIcon className="nav-icon" /> : <KeyboardIcon className="nav-icon" />}
        </button>}
        <ConversationOptions>
            {ui.voice ? (
              <label className="inline-flex min-h-[3rem] cursor-pointer items-center text-ink/70">
                <input type="checkbox" className="mr-2" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} />
                {t('chatHandsFree')}
              </label>
            ) : null}
            {!mic.listening && !thinking && <button className="link-quiet" onClick={ui.onSpeakLang}>Change speech languages</button>}
            {props.onGuided ? (
              <button className="link-quiet" onClick={props.onGuided} data-testid="open-guided">
                {t('chatGuided')}
              </button>
            ) : null}
            {props.resources}
        </ConversationOptions>
      </div>
    </div>
  );
}
