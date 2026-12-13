import { headState } from './head/activity';
// The local report flow is available to guests and account holders.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { LangCode } from './lib/extract';
import { hasReportDetails, newReport, pendingQuestions, type Report } from './lib/report';
import { canMeter } from './lib/useListen';
import { speech } from './lib/speech';
import { setCuesEnabled } from './lib/cues';
import { loadLang, loadReports, saveLang, saveReport } from './lib/storage';
import { readSpeechLanguages, saveSpeechLanguages, replyVoice } from './lib/speechLanguages';
import { LANGS, t as tr, type StrKey } from './i18n/strings';
import { SAMPLE_STORIES } from './i18n/samples';
import { AssistantStatus } from './components/AssistantStatus';
import { TopBar } from './components/TopBar';
import { TalkScreen } from './screens/TalkScreen';
import { CheckScreen } from './screens/CheckScreen';
import { DoneScreen } from './screens/DoneScreen';
import { DocumentScreen } from './screens/DocumentScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { CaseDetail } from './screens/CaseDetail';
import { intakeTopic } from './lib/intakeTopics';
import { ChatScreen } from './screens/ChatScreen';
import { CallScreen } from './screens/CallScreen';
import { brainResolver } from './lib/brainResolver';
import { brainAvailable } from './lib/brain';
import { navigate } from './router';
import { Missing } from './pages/Journey';
import { currentProfile } from './lib/account';
import { sessionRecorder, type SessionMode } from './lib/sessionLog';
import { LanguageSheet } from './screens/LanguageSheet';
import type { UI } from './ui';
import { currentRevision, revision, type CaseRecord } from './lib/case';
import { CaseConflict, loadCase, onCaseChange, publishCase } from './lib/caseStore';
import { MissionController } from './components/MissionController';
import { reportLeads } from './lib/trail';
import { runTrail } from './lib/trailRun';
import { MissionPanel, UrgentContacts } from './components/MissionPanel';
import { CaseAgents } from './components/CaseAgents';
import { setAgentLink } from './lib/caseAgents';

type Stage = 'talk' | 'check' | 'done' | 'doc' | 'history' | 'chat' | 'call' | 'mission' | 'detail' | 'preview';

const SCALES = [1, 1.125, 1.25];
const PAPER = { cls: 'report-stage', hex: '#37251D', tone: 'paper' as const };

/** The interface stays in English regardless of the chosen speech language. */
const UI_LANG: LangCode = 'en-IN';

/** Language for recognition and spoken replies. Default English (India), which also hears Hinglish. */
function guessSpeakLang(): LangCode {
  const saved = readSpeechLanguages()?.[0] ?? currentProfile()?.speech_lang ?? loadLang();
  return saved && LANGS.some((l) => l.code === saved) ? saved : 'en-IN';
}

/** `?case=<id>&rev=<n>` opens one confirmed version of a saved case, pinned: it never refreshes, like a tab left open. */
function pinnedLink(): { id: string; rev: number } | null {
  try {
    const q = new URLSearchParams(location.search);
    const id = q.get('case') ?? /^\/cases\/([^/]+)$/.exec(location.pathname)?.[1];
    const rev = Number(q.get('rev'));
    return id && Number.isInteger(rev) && rev > 0 ? { id, rev } : null;
  } catch {
    return null;
  }
}

/** Drop `case` and `rev` from the address, keeping other settings such as `mode` and `speech`. */
function clearPinLink() {
  try {
    const u = new URL(location.href);
    if (!u.searchParams.has('case') && !u.searchParams.has('rev') && !u.searchParams.has('mission')) return;
    u.searchParams.delete('case');
    u.searchParams.delete('rev');
    u.searchParams.delete('mission');
    u.searchParams.delete('agent');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch {
    /* ignore */
  }
}

function loadScale(): number {
  try {
    const v = Number(localStorage.getItem('turant.scale'));
    return SCALES.includes(v) ? v : 1;
  } catch {
    return 1;
  }
}

export function useOnline() {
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

function startReport(lang:LangCode, opts:{sample?:boolean}={}) {
  const report=newReport(lang,opts), p=currentProfile();
  if(p && !opts.sample) {
    report.ownerId = p.id;
    report.reporter = {name:p.name,phone:p.phone,city:p.city,state:p.state,bank:p.bank};
  }
  return report;
}
export default function App({ casesPage = false, caseId, voiceRequested }: {
  casesPage?: boolean; caseId?: string; voiceRequested?: { current: boolean };
}) {
  const [missing,setMissing]=useState(false);
  const resumeId = new URLSearchParams(location.search).get('mission');
  const [opening,setOpening]=useState(!!caseId || !!pinnedLink() || !!resumeId);
  const lang = UI_LANG;
  const [speakLang, setSpeakLang] = useState<LangCode>(guessSpeakLang);
  const mode = new URLSearchParams(location.search).get('mode');
  const [talkMode, setTalkMode] = useState<'Talk' | 'Guided'>(mode === 'guided' ? 'Guided' : 'Talk');
  const view = new URLSearchParams(location.search).get('view');
  const directedIntake = ['speak', 'type', 'intake', 'evidence'].includes(view ?? '');
  const viewingCase = casesPage || !!caseId || !!pinnedLink();
  const [stage, setStage] = useState<Stage>(casesPage ? 'history' : view === 'evidence' ? 'mission' : 'talk');
  const [home, setHome] = useState<'talk' | 'chat'>('talk');
  const [report, setReport] = useState<Report>(() => ({ ...startReport(guessSpeakLang()),
    intakeTopic: intakeTopic(new URLSearchParams(location.search).get('topic'))?.id }));
  const [sample, setSample] = useState<string | null>(null);
  const [draft, setDraft] = useState<Report | null>(null);
  const [quiet, setQuietState] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [scale, setScale] = useState(loadScale);
  const [listening,setListening]=useState(false);
  useEffect(()=>{const change=()=>setListening(headState.busy);window.addEventListener("turant-mic",change);return ()=>window.removeEventListener("turant-mic",change);},[]);
  const [chosen, setChosen] = useState(readSpeechLanguages);
  const [langSheet, setLangSheet] = useState(!chosen);
  const [caseRec, setCaseRec] = useState<CaseRecord | null>(null);
  const [pinned, setPinned] = useState<number | undefined>(undefined);
  const [conflict, setConflict] = useState(false);
  // The version the facts being edited came from (null: no saved case known). Confirming checks it, so a stale tab
  // cannot make an old amount current again.
  const baseRev = useRef<number | null>(null);
  const speakCount = useRef(0);
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const pinnedRef = useRef(pinned);
  pinnedRef.current = pinned;
  const reportId = useRef(report.id);
  reportId.current = report.id;

  // Opened from a version link: show that version and never refresh it.
  useEffect(() => {
    const link = pinnedLink();
    const id=link?.id ?? caseId ?? resumeId;
    if (!id) return;
    let active=true;
    void Promise.all([loadReports(), loadCase(id)]).then(([list, c]) => {
      if (!active) return;
      setOpening(false);
      const r = list.find((x) => x.id === id) ?? (c ? { ...newReport(speakLang), id, ownerId: c.ownerId, sample: c.sample, createdAt: c.revisions[0].at, status: 'ready' as const, fields: currentRevision(c).fields } : null);
      if (!r) { setMissing(true); return; }
      if (!link && caseId && view === 'detail') {
        setReport(r);
        setCaseRec(c);
        setStage('detail');
        return;
      }
      if (!c) { if (link) setMissing(true); else open(r); return; }
      if (!link) {
        setReport({ ...r, fields: currentRevision(c).fields });
        setCaseRec(c);
        baseRev.current = c.currentRev;
        setStage(view === 'complaint' ? 'preview' : currentRevision(c).ledger ? 'mission' : 'doc');
        return;
      }
      const requested=link?.rev ?? c.currentRev;
      const known = revision(c, requested);
      setReport(r);
      setCaseRec(c);
      // A version number the case never had opens the live case instead.
      setPinned(known ? requested : undefined);
      baseRev.current = known ? requested : c.currentRev;
      if (!known) clearPinLink();

      setStage('doc');
    });
    return () => { active=false; };
  }, []);

  /** Reload this report and its case together (another tab may have changed both); ignores results for other cases. */
  // Once a case exists, its current version is the source of truth for the facts: the shared report store can hold
  // another tab's unconfirmed edits, so it never supplies the facts to edit from.
  // `force` applies the reload even mid-edit (after a refused confirm, or on purpose); otherwise a reload that lands
  // while the person is editing only refreshes the case, so their unsaved facts are kept and a confirm is checked.
  const syncCase = useCallback(async (id: string, force = false) => {
    const [list, c] = await Promise.all([loadReports(), loadCase(id)]);
    if (id !== reportId.current) return null;
    const editing = stageRef.current === 'check' || stageRef.current === 'talk' || stageRef.current === 'chat' || stageRef.current === 'call';
    setCaseRec(c);
    if (editing && !force) return c;
    const r = list.find((x) => x.id === id);
    if (r) setReport(c ? { ...r, fields: currentRevision(c).fields } : r);
    baseRev.current = c ? c.currentRev : null;
    return c;
  }, []);

  // Another tab confirmed a new version or a step: refresh this view, unless it is a pinned old version.
  useEffect(
    () =>
      onCaseChange((id) => {
        if (pinnedRef.current !== undefined || id !== reportId.current) return;
        void syncCase(id);
      }),
    [],
  );
  const online = useOnline();
  const assistantOnline = useSyncExternalStore(brainResolver.subscribe, brainResolver.online);
  const canChat = viewingCase ? undefined : assistantOnline;
  useEffect(() => {
    if (!viewingCase) void brainAvailable();
  }, [online, stage, viewingCase]);
  useEffect(() => {
    if (canChat === false && (stage === 'chat' || stage === 'call')) setStage(caseRec && currentRevision(caseRec).ledger ? 'mission' : 'talk');
  }, [canChat, stage, caseRec]);
  // Each probe has its own short deadline. Choose guided home after both routes have answered.
  const untouched = useRef(true);
  untouched.current = untouched.current && !hasReportDetails(report) && stage === 'talk';
  const [decided, setDecided] = useState(() => viewingCase || directedIntake || mode === 'guided' || !navigator.onLine);
  const accountId = currentProfile()?.id ?? null;
  const session = useMemo(() => report.sample ? undefined : sessionRecorder(accountId), [report.id, report.sample, accountId]);
  useEffect(() => {
    if (!session) return;
    let paused: SessionMode | undefined;
    const hide = () => { paused = session.end(); };
    const show = (e: PageTransitionEvent) => { if (e.persisted && paused) session.begin(paused); };
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', show);
    return () => {
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
      session.end();
    };
  }, [session]);
  useEffect(() => {
    if (!session || opening || missing || !decided) return;
    if (stage === 'talk') session.begin(talkMode);
    else if (stage === 'chat') session.begin('Chat');
    else if (stage === 'mission') session.begin('Guided');
    else if (stage === 'check') session.review();
    else session.end();
  }, [stage, talkMode, opening, missing, decided, session]);
  useEffect(() => {
    if (decided) return;
    let active = true;
    void brainAvailable().then((ok) => {
      if (!active) return;
      if (ok && untouched.current) {
        setHome('chat');
        setStage((s) => (s === 'talk' ? (mode === 'call' ? 'call' : 'chat') : s));
      }
      setDecided(true);
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(()=>{
    const mode=stage==='check'||stage==='history'?2:stage==='doc'||stage==='done'?3:0;
    dispatchEvent(new CustomEvent('turant-stage',{detail:{mode,stage}}));
    return ()=>speech.cancelSpeech();
  },[stage]);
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
    void loadReports().then((list) => setDraft(list.find((r) => r.status === 'draft' && hasReportDetails(r)) ?? null));
  }, []);
  useEffect(refreshDraft, [refreshDraft]);

  const setQuiet = (q: boolean) => {
    setQuietState(q);
    setCuesEnabled(!q);
    if (q) speech.cancelSpeech();
  };

  // Device may lack a voice for the chosen language: fall back to Hindi, then English.
  const voiceLang = useCallback((l: LangCode): LangCode => {
    if (chosen) return l;
    if (speech.hasVoice(l) !== false) return l;
    if (speech.hasVoice('hi-IN')) return 'hi-IN';
    return 'en-IN';
  }, [chosen]);

  const say = useCallback(
    async (build: (l: LangCode) => string, deviceOnly = false) => {
      if (quiet || currentProfile()?.voice_on===false || !speech.canSpeak) return;
      const text = build(voiceLang(speakLang)).trim();
      if (!text) return;
      session?.language((deviceOnly ? replyVoice(text, voiceLang(speakLang)) : voiceLang(speakLang)) as LangCode);
      const id = ++speakCount.current;
      setSpeaking(true);
      try {
        if (deviceOnly) await speech.deviceSpeak(text, replyVoice(text, voiceLang(speakLang)));
        else await speech.speak(text, voiceLang(speakLang));
      } finally {
        if (id === speakCount.current) setSpeaking(false);
      }
    },
    [quiet, speakLang, voiceLang, session],
  );

  const ui: UI = {
    session,
    lang,
    speakLang,
    onSpeakLang: () => setLangSheet(true),
    t: (key: StrKey, vars?: Record<string, string | number>) => tr(lang, key, vars),
    say,
    quiet,
    setQuiet,
    voice: (speech.canListen || canMeter()) && !quiet,
    speaking,
    online,
  };

  const go = (s: Stage) => {
    if (s !== 'mission') setAgentLink();
    speech.cancelSpeech();
    setSpeaking(false);
    setStage(s);
    window.scrollTo(0, 0);
  };

  /** Save after every answer so a dropped connection or closed tab loses nothing. */
  const persist = (r: Report) => {
    setReport(r);
    if (hasReportDetails(r) || r.status === 'ready') {
      void saveReport(r);
      session?.result('Report details saved');
    }
  };

  async function saveActionCase(r: Report) {
    const { record } = await publishCase(r.id, r.fields, baseRev.current, new Date(), undefined, reportLeads(r), r);
    const ready = { ...r, status: 'ready' as const, updatedAt: new Date().toISOString() };
    await saveReport(ready);
    session?.result('Complaint drafted');
    if (r.id === reportId.current) {
      setReport(ready);
      setCaseRec(record);
      baseRev.current = record.currentRev;
    }
  }

  const fresh = (opts: { sample?: boolean } = {}) => {
    const r = startReport(speakLang, opts);
    setReport(r);
    setCaseRec(null);
    setPinned(undefined);
    setConflict(false);
    baseRev.current = null;
    clearPinLink();
    setSample(opts.sample ? SAMPLE_STORIES[UI_LANG] : null);
    refreshDraft();
    // The scripted demo plays on the talk screen; the chat screen has nothing to run it.
    go(!opts.sample && home === 'chat' && canChat ? 'chat' : 'talk');
  };

  const open = (r: Report) => {
    setReport(r);
    setSample(null);
    setPinned(undefined);
    setCaseRec(null);
    setConflict(false);
    // Until the case loads the base is unknown; a confirm in that moment is refused rather than guessed.
    baseRev.current = r.status === 'ready' ? -1 : null;
    reportId.current = r.id;
    clearPinLink();
    void syncCase(r.id, true);
    if (r.status === 'ready') return go('doc');
    go(pendingQuestions(r.fields, r.skipped).length ? 'talk' : 'check');
  };

  // Leave a pinned view: show the live case at its current version, with the facts that go with it.
  const leavePin = () => {
    setPinned(undefined);
    setConflict(false);
    clearPinLink();
    void syncCase(report.id, true);
    if (caseRec && currentRevision(caseRec).ledger) {
      rememberMission(caseRec.id);
      go('mission');
    }
    window.scrollTo(0, 0);
  };

  const pickLang = (langs: LangCode[]) => {
    const l = langs[0];
    saveSpeechLanguages(langs);
    setChosen(langs);
    setSpeakLang(l);
    saveLang(l);
    setLangSheet(false);
    if (report.turns.length === 0) setReport({ ...report, lang: l });
  };

  const back: Partial<Record<Stage, () => void>> = {
    mission: caseId && view === 'plan' ? () => navigate('/cases/' + encodeURIComponent(report.id) + '?view=detail')
      : () => go(home === 'chat' && canChat ? 'chat' : 'talk'),
    talk: home === 'chat' && canChat ? () => go('chat') : hasReportDetails(report) ? () => fresh() : undefined,
    check: () => go(home === 'chat' && canChat ? 'chat' : 'talk'),
    done: () => go('check'),
    // A pinned old version is read-only: Back leaves it for the current version instead of editing old facts.
    doc: pinned !== undefined ? () => leavePin() : (view === 'plan' || view === 'complaint') && caseId
      ? () => navigate('/cases/' + encodeURIComponent(report.id) + '?view=detail') : () => go('done'),
    preview: () => navigate('/cases/' + encodeURIComponent(report.id) + '?view=detail'),
    detail: () => navigate('/cases'),
    history: () => navigate('/'),
    chat: home === 'chat' ? undefined : () => go('talk'),
    call: () => go('chat'),
  };

  if (opening) return <p className="page" role="status">Opening local report…</p>;
  if (missing) return <Missing local/>;
  const bg = PAPER;
  const missionDoc = stage === 'doc' && caseRec && !!revision(caseRec, pinned ?? caseRec.currentRev)?.ledger;
  const sectionTitle = stage === 'history' ? 'Case library' : stage === 'detail' ? 'Case file'
    : stage === 'preview' ? 'Portal guide' : stage === 'mission' || missionDoc || stage === 'doc' && view === 'plan' ? 'Recovery plan' : '';
  function rememberMission(id: string) {
    const url = new URL(location.href);
    url.searchParams.delete('case');
    url.searchParams.delete('rev');
    url.searchParams.set('mission', id);
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  }
  function saveMission(c: CaseRecord) {
    if (c.id !== reportId.current) return;
    const ready = { ...report, status: 'ready' as const, fields: currentRevision(c).fields, updatedAt: new Date().toISOString() };
    setReport(ready);
    setCaseRec(c);
    baseRev.current = c.currentRev;
    void saveReport(ready);
    rememberMission(c.id);
  }

  return (
    <MissionController key={report.id} report={report} record={caseRec?.id === report.id ? caseRec : null} pinned={pinned}
      onOpen={() => go('mission')} onSaved={saveMission} onSessionResult={session?.result}>
    <div data-stage={stage} className={`flow-page ${bg.cls}`}>
      <div className="report-column" lang="en">
        <div className={'report-progress' + (sectionTitle ? ' inner-tools' : '')}>
        {sectionTitle && <p className="route-caption">{sectionTitle}{report.sample && <small> · Fictional report</small>}</p>}
        <TopBar
          ui={ui}
          tone={bg.tone}
          onBack={back[stage]}
          onScale={() => setScale((s) => SCALES[(SCALES.indexOf(s) + 1) % SCALES.length])}
        />
        {!sectionTitle && <ol className="steps" aria-label="Report progress">{['Speak','Listen','Check','Report'].map((name,i)=><li key={name} aria-current={i===(listening?1:stage==='check'?2:stage==='doc'||stage==='done'?3:0)?'step':undefined}>{name}</li>)}</ol>}
        </div>
        {caseRec && pinned === undefined && !missionDoc && ['done', 'chat', 'talk', 'call'].includes(stage) &&
          <div className="mx-5 my-2"><CaseAgents /></div>}
        {(stage === 'mission' || missionDoc) && <MissionPanel ui={ui} pinned={pinned} onCurrent={leavePin} showPlan={view === 'plan'}
          onNew={() => caseId ? navigate('/report') : fresh()}
          onChat={canChat ? () => go('chat') : undefined} onCall={canChat ? () => go('call') : undefined} />}
        {report.sample && !sectionTitle && <p className="demo-note">DEMO · Fictional report</p>}
        {!online ? <p className="mx-5 mt-2 notice">{ui.t('offlineNote')}</p> : null}

        {!decided && <main className="flex-1" aria-busy="true" />}
        {stage === 'detail' && <CaseDetail item={{ report, record: caseRec }} />}
        {decided && stage === 'talk' ? (
          <TalkScreen
            key={report.id}
            ui={ui}
            report={report}
            sample={sample}
            typedStart={view === 'type'}
            voiceRequested={!langSheet && view === 'speak' ? voiceRequested : undefined}
            hasDraft={!!draft && draft.id !== report.id}
            onChange={persist}
            onCheck={() => go('check')}
            onSample={() => fresh({ sample: true })}
            onTypeSample={() => { fresh(); navigate('/report?view=type'); }}
            onDraft={() => draft && open(draft)}
            onHistory={() => navigate('/cases')}
            onChat={canChat ? () => go('chat') : undefined}
          />
        ) : null}
        {stage === 'check' ? (
          <CheckScreen
            ui={ui}
            report={report}
            onChange={persist}
            onConfirm={async approved => {
              const ready: Report = { ...report, status: 'ready', updatedAt: new Date().toISOString() };
              // Confirming makes a version; the same facts twice make none. A correction after version 1 goes
              // straight back to the documents, now at the new version.
              try {
                const { record } = await publishCase(report.id, report.fields, baseRev.current, new Date(), undefined, reportLeads(report), report);
                // Saved either way, so a case never sits beside a draft report; the screen moves only if it is still this case.
                void saveReport(ready);
                session?.result('Complaint drafted');
                if (report.id !== reportId.current) return;
                setReport(ready);
                setCaseRec(record);
                baseRev.current = record.currentRev;
                if (approved) void runTrail(record.id, record.currentRev, approved, () => {});
                setPinned(undefined);
                setConflict(false);
                clearPinLink();
                go(record.currentRev > 1 ? 'doc' : 'done');
              } catch (e) {
                if (report.id !== reportId.current) return;
                if (e instanceof CaseConflict) {
                  // Nothing saved: show the newer version that was confirmed elsewhere, with its facts.
                  setPinned(undefined);
                  clearPinLink();
                  await syncCase(report.id, true);
                  if (report.id !== reportId.current) return;
                  setConflict(true);
                  go('doc');
                  return;
                }
                persist(ready);
                session?.result('Complaint drafted');
                setCaseRec(null);
                go('done');
              }
            }}
          />
        ) : null}
        {stage === 'done' ? <DoneScreen ui={ui} report={report} onWritten={() => go('doc')} /> : null}
        {stage === 'doc' && conflict ? (
          <p className="mx-5 mt-3 notice font-semibold" role="alert" data-testid="confirm-conflict">
            Not saved. A newer version was confirmed in another tab while you were editing. This is the newest version; use
            Correct a detail to change it.
          </p>
        ) : null}
        {(stage === 'doc' && !missionDoc || stage === 'preview') ? (
          <DocumentScreen
            key={`${report.id}:${pinned ?? 'live'}`}
            ui={ui}
            report={report}
            onChange={persist}
            onNew={() => caseId ? navigate('/report') : fresh()}
            record={caseRec}
            viewRev={pinned}
            planFirst={!!caseId && view === 'plan' && stage === 'doc' && pinned === undefined}
            pinned={pinned !== undefined}
            onCorrect={stage === 'preview' && caseRec && currentRevision(caseRec).ledger ? undefined : () => {
              setConflict(false);
              go('check');
            }}
            onOpenCurrent={leavePin}
            onCase={(c) => {
              if (c.id === reportId.current) setCaseRec(c);
            }}
          />
        ) : null}
        {stage === 'chat' ? (
          <ChatScreen
            key={report.id}
            ui={ui}
            report={report}
            onChange={persist}
            onPrepare={() => go(caseRec && currentRevision(caseRec).ledger ? 'mission' : 'check')}
            baseRev={baseRev.current ?? undefined}
            onSave={saveActionCase}
            onGuided={() => { setTalkMode('Guided'); go(caseRec && currentRevision(caseRec).ledger ? 'mission' : 'talk'); }}
            onCall={() => go('call')}
          />
        ) : null}
        {stage === 'call' ? <CallScreen key={report.id} onSave={saveActionCase} baseRev={baseRev.current ?? undefined} ui={ui} report={report} onChange={persist} onPrepare={() => go(caseRec && currentRevision(caseRec).ledger ? 'mission' : 'check')} onEnd={() => go('chat')} /> : null}
        {caseRec && pinned === undefined && !missionDoc && (stage === 'doc' || stage === 'preview') &&
          <div className="mx-5 my-2"><CaseAgents /></div>}
        {['talk','call','chat'].includes(stage) && <button className="link mx-5 mb-4 self-center" onClick={() => go('mission')}>Review payment evidence and reporting steps</button>}
        {stage === 'history' ? <HistoryScreen ui={ui} onOpen={r=>navigate('/cases/'+encodeURIComponent(r.id)+'?view=detail')} onDeleted={refreshDraft} /> : null}
        <div className="report-support">
          {stage !== 'history' && pinned === undefined && <UrgentContacts bank={String(report.fields.bank?.value || '')} />}
          {canChat !== undefined && ['talk', 'chat', 'call'].includes(stage) ? (
            <AssistantStatus online={canChat} onConnect={() => { setHome('chat'); go('chat'); }} />
          ) : null}
        </div>
      </div>
      {langSheet && decided && ['talk', 'chat', 'call'].includes(stage) ? <LanguageSheet chosen={chosen} onPick={pickLang} onClose={() => {
        if (voiceRequested) voiceRequested.current = false;
        setLangSheet(false);
      }} /> : null}
    </div>
    </MissionController>
  );
}
