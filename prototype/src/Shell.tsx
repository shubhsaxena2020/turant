import { useEffect, useRef, useState } from 'react';
import ReportFlow, { useOnline } from './App';
import { afterLogin, Credentials, ProfilePage } from './pages/AccountPages';
import { Home, Welcome, Missing, INTRO } from './pages/Journey';
import { Dashboard } from './pages/Dashboard';
import { restore, signout, useAccount } from './lib/account';
import { headState } from './head/activity';
import { Head } from './head/Head';
import { Link, navigate, useUrl } from './router';
import { Motion } from './Motion';
import './shell.css';

export default function Shell() {
  const url = useUrl();
  const path = location.pathname;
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
  const dashboardProfile = checked || !online ? profile : null;
  const signInPath = dashboard ? '/signin?from=dashboard' : '/signin';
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
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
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
  return (
    <div className="shell">
      <Motion />
      <header className="mast" ref={nav}>
        <a className="brand" href={INTRO}>
          <img src="/head/mark.svg" alt="" />
          TURANT
        </a>
        {profile ? (
          <Link className="pill account-pill" href="/dashboard" aria-label={'Dashboard for ' + profile.name}>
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
        <a className="pill call-pill" href="tel:1930" data-testid="call-1930-top">
          Call 1930
        </a>
        <button
          className="pill menu-button"
          ref={toggle}
          aria-label="Menu"
          aria-controls="navigation"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <span className="menu-label">Menu</span><span aria-hidden>☰</span>
        </button>
        {menu && (
          <nav className="drawer" id="navigation" aria-label="Main navigation">
            {[
              profile ? ['/home', 'Home'] : ['/', 'Welcome'],
              ['/dashboard', 'Dashboard'],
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
      <div className={dashboard ? undefined : 'layout'}>
        {!dashboard && <Head
          path={path}
          step={report || caseId ? step.stage : ''}
          mode={report || caseId ? (mic ? 1 : step.mode) : path === '/cases' || path === '/profile' ? 2 : path === '/home' ? 3 : 0}
        />}
        <div className="content" key={path}>
          {!online && secure && (
            <p className="offline" role="status">
              You're offline. Changes will save when you're back online.
            </p>
          )}
          {report || path === '/cases' || caseId ? (
            <ReportFlow casesPage={path === '/cases'} caseId={caseId} />
          ) : path === '/' ? (
            <Welcome profile={profile} />
          ) : dashboard ? (
            <Dashboard key={dashboardProfile?.id ?? 'guest'} profile={dashboardProfile} online={online} checked={checked} />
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
      </div>
    </div>
  );
}
