// "Talk to Turant": a two-way voice conversation, like a call with a helper who knows scams. You speak, Turant
// answers out loud, and (hands-free) it listens again. Anything that sounds like your own fraud is also written into
// the complaint in the background, so "Prepare my complaint" starts from what you already said.
import { useEffect, useRef, useState } from 'react';
import { extractFields, type Extraction } from '../lib/extract';
import { mergeExtraction, REQUIRED, type Report } from '../lib/report';
import { askBrain, siteName, type BrainError, type ChatMsg } from '../lib/brain';
import { useListen, type Outcome } from '../lib/useListen';
import { speech } from '../lib/speech';
import { Presence, type PresenceState } from '../components/Presence';
import type { UI } from '../ui';

export function ChatScreen(props: { ui: UI; report: Report; onChange: (r: Report) => void; onPrepare: () => void }) {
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
    mic.start({ lang: ui.speakLang, silenceMs: 1600, onOutcome });
  };

  function onOutcome(o: Outcome) {
    if (o.kind === 'heard') return send(o.text, o.confidence);
    if (o.kind === 'error') {
      if (o.code === 'not-allowed' || o.code === 'audio-capture') setProblem(`${t('micDeniedTitle')}. ${t('micDeniedBody')}`);
      else setProblem(o.code === 'silent' ? t('err_silent') : o.code === 'network' ? t('networkError') : t('noSpeech'));
      setTyping(true);
    }
  }

  /** The person's own story, if any: written into the complaint quietly (only confident values). */
  function captureFields(text: string, conf: number) {
    const now = new Date();
    const ext = Object.fromEntries(Object.entries(extractFields(text, { now, lang: ui.speakLang })).filter(([, v]) => v && v.confidence >= 0.7)) as Extraction;
    if (!Object.keys(ext).length) return;
    const r = rep.current;
    const m = mergeExtraction(r.fields, ext, { source: 'voice', asrConfidence: conf || undefined, mode: 'story' });
    if (!m.changed.length) return;
    props.onChange({ ...r, turns: [...r.turns, text], fields: m.fields, conflicts: [...r.conflicts, ...m.conflicts], updatedAt: now.toISOString() });
  }

  async function send(text: string, conf = 0) {
    const said = text.trim();
    if (!said || thinking) return;
    captureFields(said, conf);
    const history: ChatMsg[] = [...msgs, { role: 'user', content: said }];
    setMsgs(history);
    setThinking(true);
    setProblem(null);
    let reply: ChatMsg;
    try {
      // the opening greeting is the app's, not the model's: leave it out of what the model sees
      reply = await askBrain(history.slice(1), ui.speakLang, rep.current.fields);
    } catch (e) {
      if (!live.current) return;
      setThinking(false);
      const code = e as BrainError;
      setProblem(code === 'busy' ? t('chatBusy') : code === 'bad' ? t('chatBad') : t('chatOffline'));
      return;
    }
    if (!live.current) return;
    setThinking(false);
    setMsgs([...history, reply]);
    if (!ui.quiet) {
      setSpeaking(true);
      await speech.speak(reply.content, ui.speakLang);
      if (!live.current) return;
      setSpeaking(false);
    }
    if (handsFree && ui.voice && !typing && live.current) listen();
  }

  const onPresence = () => {
    if (mic.listening) return mic.stop();
    if (speaking) {
      speech.cancelSpeech();
      setSpeaking(false);
      return;
    }
    if (!thinking) listen();
  };

  const state: PresenceState = mic.listening ? 'listening' : thinking || mic.transcribing ? 'thinking' : speaking ? 'speaking' : ui.voice ? 'idle' : 'off';
  const label = mic.listening ? t('state_listening') : mic.transcribing ? t('state_transcribing') : thinking ? t('state_thinking') : speaking ? t('state_speaking') : t('state_idle');
  const known = REQUIRED.filter((k) => props.report.fields[k]).length;

  return (
    <div className="flex flex-1 flex-col" data-testid="chat">
      <main className="flex-1 px-5 pb-2 pt-6">
        <p className="eyebrow">{t('chatEyebrow')}</p>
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
        {known > 0 ? (
          <button className="btn-main mb-3" onClick={props.onPrepare} data-testid="chat-prepare">
            {t('chatPrepare')}
          </button>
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
          {ui.voice ? <Presence state={state} bars={mic.bars} label={label} onPress={onPresence} testId="chat-mic" small /> : null}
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
          </div>
        </div>
      </div>
    </div>
  );
}
