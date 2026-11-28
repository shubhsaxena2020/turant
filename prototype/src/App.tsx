// Turant v2: "a calm phone call with a helper who writes your complaint while you talk".
// Stages in a fixed order: talk → check → done → written complaint. See research/DESIGN_SPEC.md.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { LangCode } from './lib/extract';
import { newReport, pendingQuestions, type Report } from './lib/report';
import { speech } from './lib/speech';
import { setCuesEnabled } from './lib/cues';
import { loadLang, loadReports, saveLang, saveReport } from './lib/storage';
import { LANGS, t as tr, type StrKey } from './i18n/strings';
import { SAMPLE_STORIES } from './i18n/samples';
import { TopBar } from './components/TopBar';
import { TalkScreen } from './screens/TalkScreen';
import { CheckScreen } from './screens/CheckScreen';
import { DoneScreen } from './screens/DoneScreen';
import { DocumentScreen } from './screens/DocumentScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { ChatScreen } from './screens/ChatScreen';
import { brainAvailable } from './lib/brain';
import { LanguageSheet } from './screens/LanguageSheet';
import type { UI } from './ui';

type Stage = 'talk' | 'check' | 'done' | 'doc' | 'history' | 'chat';

const SCALES = [1, 1.125, 1.25];
// Wispr Flow cream on every screen.
const PAPER = { cls: 'bg-paper text-ink', hex: '#FFFFEB', tone: 'paper' as const };

/** Everything on screen and everything Turant says is in English. */
const UI_LANG: LangCode = 'en-IN';

/** The language the person will *speak* (only the recogniser uses it). Default English (India), which also hears Hinglish. */
function guessSpeakLang(): LangCode {
  const saved = loadLang();
  return saved && LANGS.some((l) => l.code === saved) ? saved : 'en-IN';
}

function loadScale(): number {
  try {
    const v = Number(localStorage.getItem('turant.scale'));
    return SCALES.includes(v) ? v : 1;
  } catch {
    return 1;
  }
}

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export default function App() {
  const lang = UI_LANG;
  const [speakLang, setSpeakLang] = useState<LangCode>(guessSpeakLang);
  const [stage, setStage] = useState<Stage>('talk');
  const [report, setReport] = useState<Report>(() => newReport(guessSpeakLang()));
  const [sample, setSample] = useState<string | null>(null);
  const [draft, setDraft] = useState<Report | null>(null);
  const [quiet, setQuietState] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [scale, setScale] = useState(loadScale);
  const [langSheet, setLangSheet] = useState(false);
  const speakCount = useRef(0);
  const online = useOnline();
  // Conversation mode needs the team's AI server; offered only while it answers (never in the Docker build).
  const [canChat, setCanChat] = useState(false);
  useEffect(() => {
    if (online) void brainAvailable().then(setCanChat);
  }, [online, stage]);

  useEffect(() => {
    document.documentElement.style.setProperty('--scale', String(scale));
    try {
      localStorage.setItem('turant.scale', String(scale));
    } catch {
      /* ignore */
    }
  }, [scale]);

  useEffect(() => {
    document.documentElement.lang = 'en';
    document.body.style.background = PAPER.hex;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAPER.hex);
  }, [stage]);

  const refreshDraft = useCallback(() => {
    void loadReports().then((list) => setDraft(list.find((r) => r.status === 'draft' && r.turns.length > 0) ?? null));
  }, []);
  useEffect(refreshDraft, [refreshDraft]);

  const setQuiet = (q: boolean) => {
    setQuietState(q);
    setCuesEnabled(!q);
    if (q) speech.cancelSpeech();
  };

  // Device may lack a voice for the chosen language: fall back to Hindi, then English.
  const voiceLang = useCallback((l: LangCode): LangCode => {
    if (speech.hasVoice(l) !== false) return l;
    if (speech.hasVoice('hi-IN')) return 'hi-IN';
    return 'en-IN';
  }, []);

  const say = useCallback(
    async (build: (l: LangCode) => string) => {
      if (quiet || !speech.canSpeak) return;
      const text = build(voiceLang(lang)).trim();
      if (!text) return;
      const id = ++speakCount.current;
      setSpeaking(true);
      try {
        await speech.speak(text, voiceLang(lang));
      } finally {
        if (id === speakCount.current) setSpeaking(false);
      }
    },
    [quiet, lang, voiceLang],
  );

  const ui: UI = {
    lang,
    speakLang,
    onSpeakLang: () => setLangSheet(true),
    t: (key: StrKey, vars?: Record<string, string | number>) => tr(lang, key, vars),
    say,
    quiet,
    setQuiet,
    voice: speech.canListen && !quiet,
    speaking,
    online,
  };

  const go = (s: Stage) => {
    speech.cancelSpeech();
    setSpeaking(false);
    setStage(s);
    window.scrollTo(0, 0);
  };

  /** Save after every answer so a dropped connection or closed tab loses nothing. */
  const persist = (r: Report) => {
    setReport(r);
    if (r.turns.length > 0 || r.status === 'ready') void saveReport(r);
  };

  const fresh = (opts: { sample?: boolean } = {}) => {
    const r = newReport(speakLang, opts);
    setReport(r);
    setSample(opts.sample ? SAMPLE_STORIES[UI_LANG] : null);
    refreshDraft();
    go('talk');
  };

  const open = (r: Report) => {
    setReport(r);
    setSample(null);
    if (r.status === 'ready') return go('doc');
    go(pendingQuestions(r.fields, r.skipped).length ? 'talk' : 'check');
  };

  const pickLang = (l: LangCode) => {
    setSpeakLang(l);
    saveLang(l);
    setLangSheet(false);
    if (report.turns.length === 0) setReport({ ...report, lang: l });
  };

  const back: Partial<Record<Stage, () => void>> = {
    talk: report.turns.length ? () => fresh() : undefined,
    check: () => go('talk'),
    done: () => go('check'),
    doc: () => go('done'),
    history: () => go('talk'),
    chat: () => go('talk'),
  };

  const bg = PAPER;

  return (
    <div className={`min-h-[100dvh] overflow-x-clip ${bg.cls}`}>
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[560px] flex-col" lang="en">
        <TopBar
          ui={ui}
          tone={bg.tone}
          onBack={back[stage]}
          onScale={() => setScale((s) => SCALES[(SCALES.indexOf(s) + 1) % SCALES.length])}
        />
        {!online ? <p className="mx-5 mt-2 notice">{ui.t('offlineNote')}</p> : null}

        {stage === 'talk' ? (
          <TalkScreen
            key={report.id}
            ui={ui}
            report={report}
            sample={sample}
            hasDraft={!!draft && draft.id !== report.id}
            onChange={persist}
            onCheck={() => go('check')}
            onSample={() => fresh({ sample: true })}
            onDraft={() => draft && open(draft)}
            onHistory={() => go('history')}
            onChat={canChat ? () => go('chat') : undefined}
          />
        ) : null}
        {stage === 'check' ? (
          <CheckScreen
            ui={ui}
            report={report}
            onChange={persist}
            onConfirm={() => {
              persist({ ...report, status: 'ready', updatedAt: new Date().toISOString() });
              go('done');
            }}
          />
        ) : null}
        {stage === 'done' ? <DoneScreen ui={ui} report={report} onWritten={() => go('doc')} /> : null}
        {stage === 'doc' ? <DocumentScreen ui={ui} report={report} onChange={persist} onNew={() => fresh()} /> : null}
        {stage === 'chat' ? (
          <ChatScreen
            ui={ui}
            report={report}
            onChange={persist}
            onPrepare={() => go(pendingQuestions(report.fields, report.skipped).length ? 'talk' : 'check')}
          />
        ) : null}
        {stage === 'history' ? <HistoryScreen ui={ui} onOpen={open} onDeleted={refreshDraft} /> : null}
      </div>
      {langSheet ? <LanguageSheet ui={ui} onPick={pickLang} onClose={() => setLangSheet(false)} /> : null}
    </div>
  );
}
