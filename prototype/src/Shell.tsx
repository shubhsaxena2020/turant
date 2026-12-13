import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ReportFlow, { useOnline } from './App';
import { afterLogin, Credentials, ProfilePage } from './pages/AccountPages';
import { Home, Welcome, Missing, INTRO } from './pages/Journey';
import { dashboardView } from './lib/adminRoute';
import { QuickActions, ReportHome } from './pages/ReportHome';
import { adminSnapshot, restore, signout, useAccount } from './lib/account';
import { headState } from './head/activity';
import { Head } from './head/Head';
import { Link, navigate, useUrl } from './router';
import { ListIcon } from './components/icons';
import { WarmIcon } from './components/WarmIcon';
import './shell.css';

export default function Shell() {
  const url = useUrl();
  const path = location.pathname;
  const query = new URLSearchParams(location.search);
  const view = query.get('view');
  const [phone] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const reportHome = path === '/report' && !query.has('case') && !query.has('mission') &&
    (view === 'home' || (!view && phone && !query.has('mode') && !query.has('speech')));
  const [voiceLaunch, setVoiceLaunch] = useState(0);
  const voiceRequested = useRef(false);
  useEffect(() => { if (view !== 'speak' || path !== '/report') voiceRequested.current = false; }, [view, path]);
  const report = path === '/report' || (path === '/' && new URLSearchParams(location.search).has('case'));
  const { profile, checked } = useAccount();
  // On the hosted site the intro is the front page; the offline backup app keeps its own welcome page.
  const toIntro = path === '/' && !report && location.hostname.endsWith('.vercel.app');
  useEffect(() => { if (toIntro) location.replace(INTRO); }, [toIntro]);
  const online = useOnline();
  const [step, setStep] = useState({mode:0,stage:'talk'}),
    [mic, setMic] = useState(false);
  useEffect(() => {
    const stage = (e: Event) => setStep((e as CustomEvent<typeof step>).detail);
    const activity = () => setMic(headState.busy);
    window.addEventListener('turant-stage', stage);
    window.addEventListener('turant-mic', activity);
    return () => {
      window.removeEventListener('turant-stage', stage);
      window.removeEventListener('turant-mic', activity);
    };
  }, []);
  const [error, setError] = useState('');
  const secure = path === '/profile' || path === '/home';
  const dashboard = path === '/dashboard';
  const signInPath = dashboard ? '/signin?from=admin' : '/signin';
  const credentials = path === '/signup' || path === '/signin';
  const caseId = /^\/cases\/([^/]+)$/.exec(path)?.[1];
  useEffect(() => {
    if (secure || dashboard || credentials && profile) void restore();
  }, [secure, dashboard, credentials, online]);
  useEffect(() => {
    if (location.pathname !== path) return;
    if (checked && secure && !profile) navigate('/signin', true);
    else if (checked && credentials && profile)
      navigate(afterLogin(path === '/signup'), true);
  }, [checked, path, secure, credentials, profile]);
  // The console link appears only when /api/admin says this account is on the team list (checked once per sign-in).
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminKnown, setAdminKnown] = useState(false);
  useEffect(() => {
    setIsAdmin(false); setAdminKnown(false);
    if (!profile || !checked || !online) return;
    let live = true;
    adminSnapshot().then(() => live && (setIsAdmin(true), setAdminKnown(true)), () => live && setAdminKnown(true));
    return () => { live = false; };
  }, [profile?.id, checked, online]);
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (workspace.current) workspace.current.scrollTop = 0;
  }, [path, view, step.stage]);
  // Some phone keyboards cover the layout viewport while shrinking only the visual viewport.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const style = document.documentElement.style;
    const fit = () => {
      const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      if (viewport.scale === 1 && covered > 1 && document.activeElement?.matches('input,textarea,select')) {
        style.setProperty('--typing-height', viewport.height + 'px');
        style.setProperty('--typing-inset', covered + 'px');
      } else {
        style.removeProperty('--typing-height');
        style.removeProperty('--typing-inset');
      }
    };
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    document.addEventListener('focusin', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
      document.removeEventListener('focusin', fit);
      style.removeProperty('--typing-height');
      style.removeProperty('--typing-inset');
    };
  }, []);
  useEffect(() => {
    setMenu(false);
    setError('');
    document.title = (path === '/' ? 'Welcome' : path.slice(1).split('/')[0]) + ' · Turant';
  }, [url]);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false);
        toggle.current?.focus();
      }
    };
    const outside = (e: PointerEvent) => {
      if (!nav.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', outside);
    };
  }, [menu]);
  function startSpeaking() {
    if ((report || caseId) && !reportHome && step.stage === 'talk' && workspace.current?.querySelector('.talk-workspace')) {
      window.dispatchEvent(new Event('turant-press-mic'));
      return;
    }
    if ((report || caseId) && !reportHome && ['chat', 'call'].includes(step.stage)) {
      const micButton = workspace.current?.querySelector<HTMLButtonElement>('.flow');
      if (micButton) micButton.click();
      else workspace.current?.querySelector<HTMLInputElement>('.action-zone input')?.focus();
      return;
    }
    voiceRequested.current = true;
    setVoiceLaunch(n => n + 1);
    navigate('/report?view=speak');
  }
  return (
    <div className="shell warm-ui">
      <header className="mast" ref={nav}>
        <a className="brand" href={INTRO}>
          <WarmIcon name="mark" />
          Turant
        </a>
        {profile ? (
          <Link className="pill account-pill" href="/profile" aria-label={'Profile of ' + profile.name}>
            <span className="avatar" aria-hidden>{profile.name.trim().slice(0, 1)}</span>
            <span>{profile.name.trim().split(/\s+/)[0]}</span>
          </Link>
        ) : <>
          <Link className="pill signin-pill" href={signInPath}>
            <svg viewBox="0 0 24 24" width="17" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><circle cx="12" cy="8" r="3.3"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
            Sign in
          </Link>
          <Link className="pill signup-pill" href="/signup">Create account</Link>
        </>}
        <button
          className="pill menu-button"
          ref={toggle}
          aria-label="Menu"
          aria-controls="navigation"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <ListIcon className="nav-icon" /><span>Menu</span>
        </button>
        {menu && (
          <nav className="drawer" id="navigation" aria-label="Main navigation">
            {[
              profile ? ['/home', 'Home'] : ['/', 'Welcome'],
              ['/report', 'Report'],
              ['/cases', 'My cases'],
              profile ? ['/profile', 'Profile'] : [signInPath, 'Sign in'],
            ].map(([to, label]) => (
              <Link
                key={to}
                href={to}
                aria-current={path === to || (caseId && to === '/cases') ? 'page' : undefined}
              >
                {label}
              </Link>
            ))}
            {isAdmin && <Link href="/admin">Admin console</Link>}
            {!profile && <Link href="/signup">Create account</Link>}
            <a href={INTRO + '#how'}>How it works ↗</a>
            {profile && (
              <button
                disabled={!online}
                onClick={() =>
                  void signout()
                    .then(() => navigate('/'))
                    .catch(() => setError('Could not sign out. Please try again.'))
                }
              >
                Sign out
              </button>
            )}
            {error && <p role="alert">{error}</p>}
          </nav>
        )}
      </header>
      <div className={`layout${report && !reportHome && ['talk', 'chat'].includes(step.stage) ? ' conversation-layout' : ''}`} ref={workspace}>
        <div className="content" key={path}>
          {!online && secure && (
            <p className="offline" role="status">
              You're offline. Changes will save when you're back online.
            </p>
          )}
          {reportHome ? (
            <ReportHome name={profile?.name.split(/\s+/)[0]} onSpeak={startSpeaking} />
          ) : report || path === '/cases' || caseId ? (
            <ReportFlow key={[view, query.get('topic'), voiceLaunch].join('/')} casesPage={path === '/cases'} caseId={caseId}
              voiceRequested={voiceRequested} />
          ) : path === '/' ? (
            <Welcome profile={profile} />
          ) : dashboard ? (
            <AdminOnly view={dashboardView(!!profile, checked, adminKnown ? isAdmin : null)} />
          ) : credentials ? (
            <Credentials signup={path === '/signup'} online={online} />
          ) : secure ? (
            profile && (checked || !online) ? (
              path === '/home' ? (
                <Home profile={profile} />
              ) : (
                <ProfilePage key={profile.id} profile={profile} online={online} />
              )
            ) : (
              <p role="status">Opening account…</p>
            )
          ) : (
            <Missing />
          )}
        </div>
        <Head
          path={path}
          step={report || caseId ? step.stage : ''}
          mode={report || caseId ? (mic ? 1 : step.mode) : path === '/cases' || path === '/profile' ? 2 : path === '/home' ? 3 : 0}
        />
      </div>
      <QuickActions home={reportHome} cases={path.startsWith('/cases')} speak={report && !reportHome && ['talk','chat','call'].includes(step.stage)} micBusy={mic}
        account={credentials || path === '/profile'} signedIn={!!profile} onSpeak={startSpeaking} />
    </div>
  );
}

function AdminOnly({ view }: { view: ReturnType<typeof dashboardView> }) {
  useEffect(() => { if (view === 'to-admin') navigate('/admin', true); }, [view]);
  if (view === 'wait' || view === 'to-admin') return <p role="status">Opening�</p>;
  return (
    <main className="page">
      <h1>Admins only</h1>
      <p>{view === 'sign-in' ? 'Sign in with a team account to continue.' : 'This area is for the Turant team. Your own cases and profile are in the menu.'}</p>
      {view === 'sign-in' ? <Link className="under" href="/signin?from=admin">Sign in</Link> : <Link className="under" href="/report">Report a fraud</Link>}
    </main>
  );
}