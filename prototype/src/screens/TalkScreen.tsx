// The call. A calm helper listens, writes the complaint while you talk, asks only
// for what is missing (one breath, one question), and reads numbers back.
import { sttContext } from '../lib/whisper';
import { useEffect, useMemo, useRef, useState } from 'react';
import { detectIntent, extractFields, SCAM_TYPES, wordCount, type Extraction, type FieldKey } from '../lib/extract';
import { hasReportDetails, mergeExtraction, pendingQuestions, setField, type QuestionKey, type Report } from '../lib/report';
import { commitAnswer, interpret, shownValues, spokenValues } from '../lib/answer';
import { BANK_CHIPS, EXPLICIT, keypadField, TOP_BANKS, viaToSource, type Via } from '../lib/choices';
import { buildLetter } from '../lib/letter';
import { displayValue } from '../lib/outputs';
import { useListen, type Outcome } from '../lib/useListen';
import { cue } from '../lib/cues';
import { speech } from '../lib/speech';
import { applyHeard, localReply, requestKind, spokenFacts } from '../lib/conversation';
import { askBrain, type ChatMsg } from '../lib/brain';
import { SAMPLE_ANSWERS } from '../i18n/samples';
import { scamLabel, t as tr, type StrKey } from '../i18n/strings';
import { Presence, type PresenceState } from '../components/Presence';
import { LetterView } from '../components/LetterView';
import { Keypad } from '../components/Keypad';
import { Row, Sheet } from '../components/Sheet';
import { CheckIcon, KeyboardIcon } from '../components/icons';
import type { UI } from '../ui';
import { useFactPreview } from '../head/useFactPreview';
import { ModelIcon } from '../head/ModelIcon';
import { reactHead } from '../head/activity';
import { modelSizeMb } from '../lib/whisper';

import { acceptsGuess, guessPrompt } from '../lib/amountGuess';
import { useMission } from '../components/MissionController';
import { ChatAgents, noteEmailRequest } from '../components/ChatAgents';
import { intakeTopic } from '../lib/intakeTopics';

interface Pending {
  guessed?: boolean;
  q: QuestionKey;
  ext: Extraction;
  keys: FieldKey[];
  via: Via;
  conf: number;
}

type SheetKind = null | 'keypad' | 'choices' | 'type';

/** A spoken amount under ₹100 usually lost its "thousand" / "lakh" to the recogniser: offer those. */
function bigger(ext: Extraction): Extraction[] {
  const v = Number(ext.amount?.value);
  if (!ext.amount || !(v > 0 && v < 100)) return [];
  return [1000, 100000].map((m) => ({ amount: { value: v * m, confidence: 1 } }) as Extraction);
}

export function TalkScreen(props: {
  ui: UI;
  report: Report;
  sample: string | null;
  typedStart?: boolean;
  voiceRequested?: { current: boolean };
  hasDraft: boolean;
  onChange: (r: Report) => void;
  onCheck: () => void;
  onSample: () => void;
  onTypeSample: () => void;
  onDraft: () => void;
  onHistory: () => void;
  /** Conversation mode (only when the AI server is up). */
  onChat?: () => void;
}) {
  const { ui, report } = props;
  const mission = useMission();
  const { t } = ui;
  const mic = useListen();
  const [typing, setTyping] = useState(props.typedStart || !ui.voice);
  const [thinking, setThinking] = useState(false);
  const [said, setSaid] = useState<string[]>([]);
  const [misses, setMisses] = useState<Partial<Record<QuestionKey | 'story', number>>>({});
  const [askRound, setAskRound] = useState(0);
  const [confirm, setConfirm] = useState<Pending | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [heard, setHeard] = useState('');
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [fresh, setFresh] = useState<FieldKey[]>([]);
  const [typed, setTyped] = useState('');
  const [denied, setDenied] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ack = useRef('');
  const dialogue = useRef<ChatMsg[]>([]);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const rep = useRef(report);
  rep.current = report;
  // Read after speech ends: a sheet opened while the question was spoken must stop auto-listening.
  const sheetOpen = useRef(sheet);
  sheetOpen.current = sheet;

  const storyMode = !hasReportDetails(report);
  const q: QuestionKey | undefined = storyMode ? undefined : pendingQuestions(report.fields, report.skipped)[0];
  const letter = useMemo(() => buildLetter(report, ui.lang), [report, ui.lang]);
  const conflict = report.conflicts[0];
  const sampleRun = !!report.sample;
  const canMic = ui.voice && !typing && !denied;
  const switchToMic = ui.voice && typing && !denied;
  /** Back from Check with every question answered: the user may add to the story, then continue. */
  const tellMore = !storyMode && !q && askRound === 0;

  useEffect(() => setTyping(props.typedStart || !ui.voice), [ui.voice, props.typedStart]);

  // ---------- listening ----------
  const listenStory = () =>
    mic.start({ lang: ui.speakLang, simulate: sampleRun && storyMode ? props.sample : null, conversation: true, onOutcome: onStory });
  const listenAnswer = (question: QuestionKey) =>
    mic.start({
      lang: ui.speakLang,
      simulate: sampleRun ? SAMPLE_ANSWERS[question] ?? null : null,
      silenceMs: 2000,
      numberAnswer: question === 'amount' || question === 'utr' || question === 'suspect',
      onOutcome: (o) => onAnswerOutcome(question, o),
    });
  const listenYesNo = (p: Pending) =>
    mic.start({
      lang: ui.speakLang,
      simulate: sampleRun ? 'yes' : null,
      silenceMs: 1200,
      onOutcome: (o) => onConfirmOutcome(p, o),
    });

  /** Every failure says what happened and what to do; typing is always offered, so it is never a dead end. */
  const handleError = (o: Outcome) => {
    if (o.kind !== 'error') return;
    reactHead('error');
    if (o.code === 'not-allowed' || o.code === 'audio-capture') {
      setDenied(true);
      setTyping(true);
      setProblem(`${t('micDeniedTitle')}. ${t('micDeniedBody')}`);
    } else if (o.code === 'silent') {
      setProblem(t('err_silent')); // mic stays available: they can fix the mic and try again
    } else {
      setTyping(true);
      setProblem(o.code === 'model' ? t('err_model') : o.code === 'network' ? t('networkError') : o.code === 'unsupported' ? t('noSpeech') : t('err_noWords'));
    }
  };

  // ---------- the story ----------
  function onStory(o: Outcome) {
    if (o.kind === 'error') return handleError(o);
    if (o.kind === 'nothing') {
      reactHead('error');
      setLine(t('reprompt'));
      void ui.say((l) => tr(l, 'reprompt'));
      return;
    }
    acceptStory(o.text, o.confidence, o.simulated ? 'sample' : 'voice');
  }

  function handleRequest(text: string, via: Via, question?: QuestionKey, confirmation?: Pending) {
    setSaid(s => s[s.length - 1] === text ? s : [...s, text].slice(-12));
    noteEmailRequest(text);
    const handled = mission?.hear(text, viaToSource(via));
    if (handled) {
      void handled.then(reply => { if (mounted.current) { setLine(reply); void ui.say(() => reply, true); } });
      return true;
    }
    if (mission?.enabled) {
      setLine('Review this payment in your recovery case.');
      return true;
    }
    setHeard('');
    const kind = requestKind(text);
    if (kind === 'statement' || kind === 'correction') return false;
    if (kind === 'skip' && question) { skip(question); return true; }
    const next = confirmation ? t('confirmQ', { v: shownValues(confirmation.ext, confirmation.keys, ui.lang) })
      : question ? t(`q_${question}` as StrKey) : t('openQ');
    const previous = dialogue.current[dialogue.current.length - 1]?.content || next;
    const history: ChatMsg[] = [...dialogue.current, { role: 'user', content: text }];
    if (kind === 'slow') speech.slowDown();
    setThinking(true);
    const offline = () => ({ reply: { content: localReply(text, previous, next) }, heard: undefined });
    const response = kind === 'question' && props.onChat
      ? askBrain(history, ui.speakLang, rep.current.fields).catch(offline)
      : Promise.resolve(offline());
    void response.then(async turn => {
      if (!mounted.current) return;
      const message = turn.reply.content;
      ui.session?.result('Assistant replied');
      if (turn.heard) {
        history[history.length - 1] = { role: 'user', content: turn.heard };
        setHeard(turn.heard);
        const repaired = applyHeard(rep.current, turn.heard, ui.speakLang, viaToSource(via));
        if (repaired !== rep.current) {
          rep.current = repaired;
          props.onChange(repaired);
        }
      }
      dialogue.current = [...history, { role: 'assistant' as const, content: message }].slice(-20);
      sttContext.question = message.slice(-200);
      setThinking(false);
      setLine(message);
      await ui.say(() => message);
      if (!mounted.current || !canMic || sheetOpen.current) return;
      if (confirmation) listenYesNo(confirmation);
      else if (question) listenAnswer(question);
      else listenStory();
    });
    return true;
  }

  function acceptStory(text: string, conf: number, via: Via) {
    ui.session?.turn(ui.speakLang);
    if (handleRequest(text, via)) return;
    if (via === 'voice' && (wordCount(text) < 3 || (conf > 0 && conf < 0.6))) {
      setMisses((m) => ({ ...m, story: (m.story ?? 0) + 1 }));
      setLine(`${t('reprompt')} ${t('openQ')}`);
      void ui.say((l) => `${tr(l, 'reprompt')} ${tr(l, 'openQ')}`);
      return;
    }
    setThinking(true);
    setLine(null);
    window.setTimeout(() => {
      setThinking(false);
      const now = new Date();
      const r = rep.current;
      // Unsure values (e.g. ₹5, probably ₹5,000 with "thousand" lost) are asked about, not written in.
      const ext = Object.fromEntries(Object.entries(extractFields(text, { now, lang: ui.speakLang })).filter(([, v]) => v && v.confidence >= 0.5)) as Extraction;
      const m = mergeExtraction(r.fields, ext, { source: viaToSource(via), asrConfidence: via === 'typed' ? undefined : conf, mode: 'story' });
      if (m.changed.length) cue('captured');
      setFresh(m.changed);
      const next: Report = { ...r, turns: [...r.turns, text], fields: m.fields, conflicts: [...r.conflicts, ...m.conflicts], updatedAt: now.toISOString() };
      ack.current = notedLine(next, m.changed);
      props.onChange(next);
      setAskRound((n) => n + 1);
    }, 450);
  }

  /** "Noted: ₹5,000, SBI. Just two more things." in the voice language. */
  function notedLine(r: Report, changed: FieldKey[]) {
    const vals = changed.map((k) => displayValue(k, r.fields, ui.lang)).filter(Boolean).join(', ');
    const left = pendingQuestions(r.fields, r.skipped).length;
    return [vals ? t('noted', { v: vals }) : '', left > 1 ? t('moreN', { n: left }) : left === 1 ? t('more1') : ''].filter(Boolean).join(' ');
  }

  // ---------- asking one question at a time ----------
  useEffect(() => {
    if (storyMode || conflict) return;
    let cancelled = false;
    const said = ack.current;
    ack.current = '';
    dialogue.current = [];
    if (!q) {
      // Came back from Check to add more (nothing answered on this visit yet): stay here.
      if (askRound === 0) return;
      void ui.say(() => said).then(() => !cancelled && props.onCheck());
      return;
    }
    const first = !misses[q];
    setLine(said || null);
    void ui
      .say((l) => [said && l === ui.lang ? said : '', first ? tr(l, `q_${q}` as StrKey) : `${tr(l, 'reprompt')} ${tr(l, `rq_${q}` as StrKey)}`].filter(Boolean).join(' '))
      .then(() => {
        if (cancelled || sheetOpen.current) return;
        if ((canMic || sampleRun) && !confirm) listenAnswer(q);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, askRound, conflict]);

  // Demo: the sample story plays itself through the exact same pipeline as real speech.
  useEffect(() => {
    if (sampleRun && storyMode && props.sample) listenStory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onAnswerOutcome(question: QuestionKey, o: Outcome) {
    if (o.kind === 'error') return handleError(o);
    if (o.kind === 'nothing') return miss(question);
    answer(question, o.text, o.confidence, o.simulated ? 'sample' : 'voice');
  }

  function answer(question: QuestionKey, text: string, conf: number, via: Via, countTurn = true) {
    if (countTurn) ui.session?.turn(ui.speakLang);
    if (handleRequest(text, via, question)) return;
    if (requestKind(text) === 'correction') {
      const { ext, corrected } = spokenFacts(text, ui.speakLang);
      if (corrected) return commit(ext, Object.keys(ext) as FieldKey[], via, conf);
    }
    const r = interpret(text, question, new Date(), ui.speakLang);
    if (r.kind === 'skip') return skip(question);
    if (r.kind === 'miss') return miss(question);
    if (r.kind === 'guess' || (EXPLICIT.includes(question) && via !== 'typed')) {
      const p: Pending = { guessed: r.kind === 'guess', q: question, ext: r.ext, keys: r.keys, via, conf };
      setConfirm(p);
      const alts = bigger(r.ext);
      void ui
        .say((l) => p.guessed && l === 'en-IN' ? guessPrompt : [tr(l, 'confirmQ', { v: spokenValues(r.ext, r.keys, l) }), alts[0] ? tr(l, 'orMaybe', { v: spokenValues(alts[0], ['amount'], l) }) : ''].filter(Boolean).join(' '))
        .then(() => {
        if (canMic || sampleRun) listenYesNo(p);
      });
      return;
    }
    commit(r.ext, r.keys, via, conf);
  }

  function onConfirmOutcome(p: Pending, o: Outcome) {
    if (o.kind !== 'heard') return; // stay on the confirm screen; buttons still work
    ui.session?.turn(ui.speakLang);
    if (handleRequest(o.text, o.simulated ? 'sample' : 'voice', p.q, p)) return;
    if (requestKind(o.text) === 'correction') return answer(p.q, o.text, o.confidence, o.simulated ? 'sample' : 'voice', false);
    const intent = detectIntent(o.text);
    if (intent === 'yes' && (!p.guessed || acceptsGuess(o.text))) return commit(p.ext, p.keys, p.via, p.conf);
    if (intent === 'no') return retryConfirm(p.q);
    answer(p.q, o.text, o.confidence, o.simulated ? 'sample' : 'voice', false); // they just said the right value
  }

  function retryConfirm(question: QuestionKey) {
    mic.abort();
    setConfirm(null);
    void ui.say((l) => tr(l, `rq_${question}` as StrKey)).then(() => (canMic || sampleRun) && listenAnswer(question));
  }

  function commit(ext: Extraction, keys: FieldKey[], via: Via, conf: number) {
    mic.abort();
    const { report: next, changed } = commitAnswer(rep.current, ext, keys, viaToSource(via), via === 'typed' || via === 'tap' ? undefined : conf);
    cue('captured');
    setFresh(changed);
    setConfirm(null);
    setSheet(null);
    ack.current = notedLine(next, changed);
    props.onChange(next);
    setAskRound((n) => n + 1);
  }

  function skip(question: QuestionKey, why: 'asked' | 'gaveUp' = 'asked') {
    mic.abort();
    setConfirm(null);
    setSheet(null);
    ack.current = why === 'gaveUp' ? t('giveUp') : '';
    props.onChange({ ...rep.current, skipped: [...rep.current.skipped, question], updatedAt: new Date().toISOString() });
    setAskRound((n) => n + 1);
  }

  function miss(question: QuestionKey) {
    const n = (misses[question] ?? 0) + 1;
    setMisses((m) => ({ ...m, [question]: n }));
    if (n >= 3) return skip(question, 'gaveUp');
    if (n === 2) setSheet(keypadField(question) ? 'keypad' : question === 'scamType' || question === 'bank' ? 'choices' : 'type');
    setAskRound((x) => x + 1);
  }

  // ---------- taps ----------
  const onPresence = () => {
    if (mic.listening) return mic.stop();
    setProblem(null);
    if (ui.speaking) speech.cancelSpeech(); // barge-in
    if (!canMic && !sampleRun) {
      // The typing box is already on screen; in "Type instead" mode the circle switches back to the mic.
      if (!switchToMic) return document.getElementById('typed')?.focus();
      setTyping(false);
    }
    if (storyMode) return listenStory();
    if (confirm) return listenYesNo(confirm);
    if (q) return listenAnswer(q);
    return listenStory();
  };

  const submitTyped = () => {
    const text = typed.trim();
    if (!text) return;
    setTyped('');
    setSheet(null);
    if (storyMode || !q) acceptStory(text, 1, 'typed');
    else answer(q, text, 1, 'typed');
  };

  // The raised microphone uses the same start/stop action as this screen.
  // Only an explicit tap launches recording after the language sheet closes.
  const micAction = useRef(onPresence);
  micAction.current = () => { if (!mic.transcribing && !thinking) onPresence(); };
  useEffect(() => {
    if (props.voiceRequested?.current) {
      props.voiceRequested.current = false;
      micAction.current();
    }
  }, [props.voiceRequested]);
  useEffect(() => {
    const press = () => micAction.current();
    window.addEventListener('turant-press-mic', press);
    return () => window.removeEventListener('turant-press-mic', press);
  }, []);

  const tapValue = (field: FieldKey, value: string | number) =>
    commit({ [field]: { value, confidence: 1 } } as Extraction, [field], 'tap', 1);

  // ---------- view ----------
  const micReady = canMic || sampleRun || switchToMic;
  const state: PresenceState = mic.listening ? 'listening' : thinking || mic.transcribing ? 'thinking' : ui.speaking ? 'speaking' : micReady ? 'idle' : 'off';
  const label = mic.listening ? t('state_listening') : mic.transcribing ? t('state_transcribing') : thinking ? t('state_thinking') : ui.speaking ? t('state_speaking') : micReady ? t('state_idle') : t('state_off');
  const question = q ? (misses[q] ? t(`rq_${q}` as StrKey) : t(`q_${q}` as StrKey)) : null;
  const kpField = q ? keypadField(q) : null;
  // Interim recognition previews stay local to this rail. Only accepted answers enter the report.
  const preview = useFactPreview(mic.listening, mic.live, ui.speakLang);
  const facts = {...preview,...report.fields};
  const topic = intakeTopic(report.intakeTopic);
  const icons = {amount:'coin',bank:'bank',time:'clock',scamType:'document'} as const;
  const speakName: Record<string, string> = { 'en-IN': 'English', 'hi-IN': 'Hindi', 'bn-IN': 'Bengali', 'ta-IN': 'Tamil', 'te-IN': 'Telugu', 'mr-IN': 'Marathi', 'kn-IN': 'Kannada' };

  return (
    <div className={`talk-workspace flex flex-1 flex-col ${storyMode ? 'opening-story' : ''}`}>
      <main className="talk-content flex-1 px-5 pb-2">
        {heard && <p className="ml-auto mt-4 w-fit max-w-[88%] rounded-[12px] border border-ink px-4 py-3 break-words" aria-label="Your transcript">{heard}</p>}
        <ChatAgents report={report} words={said} source="voice" />
        {storyMode && !mic.listening && !thinking && !mic.transcribing ? (
          <section className="voice-intro fade-in" data-testid="greeting">
            <p className="eyebrow">{topic?.label ?? t('greetHello')}</p>
            <h1 className="headline mt-3">
              {topic ? topic.prompt : <>{t('heroA')}
              <br />
              <em>{t('heroB')}</em></>}
            </h1>
            <p className="mt-5 text-[1.1875rem] font-medium leading-snug">{t('likeWhatsapp')}</p>
            {ui.voice ? (
              <button
                onClick={ui.onSpeakLang}
                className="mt-6 inline-flex items-center gap-2 rounded-full border border-hair bg-[#FFFFF5] px-4 min-h-[2.75rem] text-[0.975rem] font-medium"
                data-testid="speak-lang"
              >
                <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
                </svg>
                {t('speakingIn', { lang: speakName[ui.speakLang] ?? 'English' })}
                <span className="text-ink/60 underline underline-offset-4">{t('change')}</span>
              </button>
            ) : null}
          </section>
        ) : null}

        {!storyMode && question && !confirm ? (
          <section className="pt-8 fade-in" key={`${q}-${askRound}`} data-testid={`ask-${q}`}>
            {line ? <p className="text-base font-semibold text-fathom">{line}</p> : null}
            <h1 className="headline-sm mt-2">{question}</h1>
            {!misses[q!] ? (
              <p className="mt-3 text-lg text-ink/70">
                {t('example')}: {t(`ex_${q}` as StrKey)}
              </p>
            ) : null}
            {q === 'utr' ? <p className="mt-2 text-base text-ink/70">{t('help_utr')}</p> : null}
            {/* One tap fills the answer when the recogniser lost the word (KYC dropped, SBI misheard). */}
            {q === 'scamType' || q === 'bank' ? (
              <div className="mt-5 flex flex-wrap gap-2" data-testid={`chips-${q}`}>
                {(q === 'scamType' ? SCAM_TYPES.map((s) => [s, scamLabel(ui.lang, s)]) : BANK_CHIPS).map(([value, text]) => (
                  <button key={value} className="chip" onClick={() => tapValue(q as FieldKey, value)} data-testid={`chip-${value}`}>
                    {text}
                  </button>
                ))}
                {q === 'bank' ? (
                  <button className="chip" onClick={() => setSheet('type')} data-testid="chip-other-bank">
                    {t('otherBank')}
                  </button>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        {tellMore && !confirm && !mic.listening && !thinking ? (
          <section className="pt-8 fade-in" data-testid="tell-more">
            {line ? <p className="text-base font-semibold text-fathom">{line}</p> : null}
            <h1 className="headline-sm mt-2">{t('sayMore')}</h1>
          </section>
        ) : null}

        {confirm ? (
          <section className="pt-8 fade-in" data-testid="confirm">
            {line && dialogue.current[dialogue.current.length - 1]?.content === line ? <p className="mb-3">{line}</p> : null}
            <p className="eyebrow">{confirm.guessed ? 'Possible amount · please confirm' : t('iHeard')}</p>
            <p className="mt-2 font-serif text-[3rem] leading-none tracking-[-0.02em] tabular-nums break-words">{shownValues(confirm.ext, confirm.keys, ui.lang)}</p>
            <p className="mt-4 text-title">{t('isThisRight')}</p>
            {bigger(confirm.ext).length ? (
              <div className="rows mt-4" data-testid="confirm-alts">
                {bigger(confirm.ext).map((alt, i) => (
                  <Row key={i} testId={`confirm-alt-${i}`} onClick={() => commit(alt, ['amount'], 'tap', 1)}>
                    {t('orMaybe', { v: shownValues(alt, ['amount'], ui.lang) })}
                  </Row>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {storyMode && line && !mic.listening ? <p className="mt-6 text-lg font-medium text-fathom">{line}</p> : null}

        {mic.listening || thinking || mic.transcribing ? (
          <section className="live-report">
            <header className="warm-cap"><p className="cap-label">Voice report · {speakName[ui.speakLang] ?? ui.speakLang}</p>
              <h2>{mic.listening ? t('state_listening') : mic.transcribing ? t('state_transcribing') : t('state_thinking')}</h2>
              {mic.listening && <div className="hero-wave" aria-hidden="true">{mic.bars.map((height, i) =>
                <i key={i} style={{ transform: 'scaleY(' + (0.08 + 0.92 * height) + ')' }} />)}</div>}
            </header>
            <div className="transcript-slip"><p className="cap-label">Live transcript</p>
            <p className="mt-3 text-[1.55rem] leading-[1.45] font-medium min-h-[6rem] break-words" data-testid="live" aria-live="polite">
              {mic.live ? mic.live.trim().split(/\s+/).map((word,i)=><span className="live-word" key={i+'-'+word}>{word}{' '}</span>) : <span className="text-ink/45">{mic.listening ? t('listenHint') : ''}</span>}
            </p></div>
            {mic.modelProgress !== undefined ? (
              <div className="mt-2" data-testid="model-progress">
                <p className="text-base text-ink/70">{t('modelLoading', { p: Math.round(mic.modelProgress * 100), mb: modelSizeMb(ui.speakLang) })}</p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-sand">
                  <div className="h-full origin-left rounded-full bg-chord-500 transition-transform" style={{ transform: `scaleX(${mic.modelProgress})` }} />
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {!storyMode ? (
          <section className="mt-8">
            <p className="eyebrow">{fresh.length ? t('gotIt')+' · ' : ''}{t('letterTitle')}</p>
            <div className="panel mt-3 px-4 py-4">
              <LetterView sentences={letter} fresh={fresh} asking={q} gapLabel={t('notKnownYet')} className="text-lg text-ink" />
            </div>
          </section>
        ) : null}
      </main>
      <div className="action-zone flex flex-col items-center gap-2" data-testid="talk-actions">
        {confirm ? (
          <div className="w-full flex flex-col items-center gap-1">
            <button className="btn-main" onClick={() => commit(confirm.ext, confirm.keys, confirm.via, confirm.conf)} data-testid="confirm-yes">
              <CheckIcon className="w-6 h-6" /> {t('yesRight')}
            </button>
            <button className="link" onClick={() => retryConfirm(confirm.q)} data-testid="confirm-no">
              {t('noAgain')}
            </button>
          </div>
        ) : (
          <>
            {problem && !mic.listening && !mic.transcribing ? (
              <div className="notice w-full mb-2 fade-in" role="alert" data-testid="mic-problem">
                {problem}
              </div>
            ) : null}
            {state === 'off' ? (
              <p className="text-base font-medium text-ink/70">{label}</p>
            ) : (
              <Presence state={state} bars={mic.bars} tooLow={mic.tooLow} label={label} stopLabel="Stop listening" hint={t('tapToStop')} onPress={onPresence} small={!storyMode} />
            )}
            {!canMic && !sampleRun ? (
              <div className="w-full mt-2">
                <label className="sr-only" htmlFor="typed">
                  {t('typeHere')}
                </label>
                <input
                  id="typed"
                  className="line-input"
                  value={typed}
                  placeholder={q ? t(`ex_${q}` as StrKey).replace(/"/g, '') : t('typeHere')}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submitTyped()}
                />
                <button className="btn-main mt-3" onClick={submitTyped} disabled={!typed.trim()} data-testid="typed-send">
                  {t('send')}
                </button>
              </div>
            ) : null}
            {/* While answering a question the keypad / type / skip stay available; only the opening story hides them. */}
            <nav className="flex flex-wrap justify-center gap-x-5">
              {storyMode ? (
                <>
                  {canMic || sampleRun && mic.listening ? (
                    <button className="link-quiet" onClick={() => {
                      if (mic.listening) mic.abort();
                      if (sampleRun) props.onTypeSample();
                      else setTyping(true);
                    }}>
                      <KeyboardIcon className="w-5 h-5" />{t('typeInstead')}
                    </button>
                  ) : null}
                  {props.onChat && !sampleRun ? (
                    <button className="link" onClick={props.onChat} data-testid="open-chat">
                      {t('chatLink')}
                    </button>
                  ) : null}
                </>
              ) : q ? (
                <>
                  {kpField ? (
                    <button className="link" onClick={() => setSheet('keypad')} data-testid="open-keypad">
                      {t('pressNumbers')}
                    </button>
                  ) : null}
                  {q === 'bank' ? (
                    <button className="link" onClick={() => setSheet('choices')} data-testid="open-choices">
                      {t('chooseInstead')}
                    </button>
                  ) : null}
                  {canMic ? (
                    <button className="link-quiet" onClick={() => setSheet('type')}>
                      {t('typeIt')}
                    </button>
                  ) : null}
                  <button className="link-quiet" onClick={() => skip(q)} data-testid="skip">
                    {t('skipLater')}
                  </button>
                </>
              ) : tellMore ? (
                <>
                  <button className="link" onClick={props.onCheck} data-testid="to-check">
                    {t('continue')}
                  </button>
                  {canMic ? (
                    <button className="link-quiet" onClick={() => setSheet('type')}>
                      {t('typeIt')}
                    </button>
                  ) : null}
                </>
              ) : null}
            </nav>
          </>
        )}
      </div>

      {storyMode && !mic.listening && !thinking && !mic.transcribing &&
        <details className="story-example"><summary>See an example</summary><p>{t('openEx')}</p></details>}
      <ul className="fact-rail" aria-label="Report details">
          {(Object.keys(icons) as (keyof typeof icons)[]).map(k=>{
            const value=displayValue(k,facts,ui.lang);
            return <li key={k} data-filled={!!value}><ModelIcon name={icons[k]}/>
              <span><small>{t(('f_'+k) as StrKey)}</small>{value && <strong key={value}>{value}</strong>}</span>
            </li>;
          })}
      </ul>
      {/* Less frequent choices sit below the pinned area, so the pinned area stays short on small phones with large text. */}
      {storyMode && !mic.listening && !confirm ? (
        <nav className="flex flex-wrap justify-center gap-x-5 px-5 pb-6" data-testid="more-links">
          {!sampleRun && <button className="link" onClick={props.onSample} data-testid="sample">{t('sampleLink')}</button>}
          {props.hasDraft ? (
            <button className="link-quiet" onClick={props.onDraft}>
              {t('draftAgain')}
            </button>
          ) : null}
          <button className="link-quiet" onClick={() => ui.setQuiet(!ui.quiet)}>
            {ui.quiet ? t('soundBack') : t('quietMode')}
          </button>
          <button className="link-quiet" onClick={props.onHistory}>
            {t('pastReports')}
          </button>
        </nav>
      ) : null}

      {sheet === 'keypad' && q && kpField ? (
        <Sheet title={t(`q_${q}` as StrKey)} closeLabel={t('closeSheet')} onClose={() => setSheet(null)} testId="sheet-keypad">
          <Keypad field={kpField} doneLabel={t('send')} onDone={(d) => tapValue(kpField, kpField === 'amount' ? Number(d) : d)} />
        </Sheet>
      ) : null}

      {sheet === 'choices' && q ? (
        <Sheet title={t(`q_${q}` as StrKey)} closeLabel={t('closeSheet')} onClose={() => setSheet(null)} testId="sheet-choices">
          <div className="rows">
            {(q === 'scamType' ? SCAM_TYPES.map((s) => [s, scamLabel(ui.lang, s)]) : TOP_BANKS.map((b) => [b, b])).map(([value, text]) => (
              <Row key={value} onClick={() => tapValue(q as FieldKey, value)} testId={`choice-${value}`}>
                {text}
              </Row>
            ))}
          </div>
        </Sheet>
      ) : null}

      {sheet === 'type' ? (
        <Sheet title={question ?? t('openQ')} closeLabel={t('closeSheet')} onClose={() => setSheet(null)} testId="sheet-type">
          <input
            className="line-input"
            autoFocus
            value={typed}
            placeholder={q ? t(`ex_${q}` as StrKey).replace(/"/g, '') : t('typeHere')}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitTyped()}
          />
          <button className="btn-main mt-5" onClick={submitTyped} disabled={!typed.trim()}>
            {t('send')}
          </button>
        </Sheet>
      ) : null}

      {conflict ? (
        <Sheet title={t('conflictTitle')} closeLabel={t('closeSheet')} onClose={() => props.onChange({ ...report, conflicts: report.conflicts.slice(1) })} testId="sheet-conflict">
          <p className="text-lg text-body">{t('conflictBody', { field: t(`f_${conflict.field}` as StrKey) })}</p>
          <div className="rows mt-2">
            {[conflict.current, conflict.incoming].map((v, i) => (
              <Row key={i} onClick={() => props.onChange(setField(report, conflict.field, { ...v, confidence: 1 }))}>
                <span className="text-title">{displayValue(conflict.field, { [conflict.field]: v }, ui.lang)}</span>
              </Row>
            ))}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
