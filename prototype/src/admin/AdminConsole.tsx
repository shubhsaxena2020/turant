import { useCallback, useEffect, useRef, useState } from 'react';
import { adminResetPassword, adminSnapshot, ApiError, restore, useAccount } from '../lib/account';
import { Link, navigate, useUrl } from '../router';
import './admin.css';

type Brain = {
  online: boolean; error?: string; started_at?: string; uptime_s?: number;
  model?: { name: string; ok: boolean | null; latency_ms: number | null };
  stt?: { ok: boolean | null; latency_ms: number | null };
  counters?: { chat_turns: number; call_turns: number; stt_requests: number; evidence_lookups: number; agent_actions: Record<string, number>; errors: Record<string, number> };
  latency?: Record<string, { count: number; avg_ms: number | null; p95_ms: number | null }>;
  events?: { kind: string; status: string; at: string; summary: string }[];
};
export type Snapshot = {
  accounts: {
    total: number; signups_today: number; signups_7d_by_day: { day: string; count: number }[]; active_sessions: number;
    signins_24h: number | null; recent_accounts: { email: string; initial: string; created_at: string }[];
  };
  console: {
    users: AdminUser[]; signins: { at: string; name: string; email: string; device: string; result: string }[];
    signins_recorded: boolean; signins_note: string; cases_stored: boolean; cases_note: string;
  };
  rate_limit_hits_1h: number; brain: Brain; generated_at: string; db_ms?: number;
};
export type AdminUser = {
  id: string; name: string; email: string; phone: string; city: string; state: string; bank: string; speech_lang: string;
  created_at: string; last_signin: string | null; signin_count: number | null; active_sessions: number;
};
type Level = 'ok' | 'warn' | 'bad' | 'idle';
const VIEWS = [['overview', 'Overview'], ['users', 'Users'], ['signins', 'Sign-ins'], ['cases', 'Cases'], ['agents', 'Agents'], ['outbox', 'Outbox'], ['accounts', 'Accounts'], ['system', 'System']] as const;
const KIND: Record<string, string> = { comms: 'Bank comms', portal: 'Portal', trail: 'Money trail', email: 'Email', ivr_call: 'IVR call' };
const kind = (k: string) => KIND[k] ?? k;
const num = (n: number | null | undefined) => (n == null ? '-' : n.toLocaleString('en-IN'));
const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const stamp = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
function span(s?: number) {
  if (s == null) return '-';
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
}
const LEVEL_TEXT: Record<Level, string> = { ok: 'Healthy', warn: 'Degraded', bad: 'Down', idle: 'Unknown' };

function Health({ name, level, detail, ms }: { name: string; level: Level; detail: string; ms?: number | null }) {
  return <li className={'adm-health ' + level}>
    <span className="adm-dot" aria-hidden />
    <div><h3>{name}</h3><p>{detail}</p></div>
    <div className="adm-health-r"><strong>{LEVEL_TEXT[level]}</strong><span className="adm-num">{ms == null ? '' : ms + ' ms'}</span></div>
  </li>;
}

function Bars({ data, label }: { data: { label: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value)), W = 420, slot = W / data.length, bw = Math.min(56, slot * 0.6), H = 150, top = 18, base = H - 22;
  return <svg className="adm-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label + ': ' + data.map((d) => `${d.label} ${d.value}`).join(', ')}>
    <line x1="0" x2={W} y1={base} y2={base} stroke="var(--line)" />
    {data.map((d, i) => {
      const h = (d.value / max) * (base - top), x = i * slot + (slot - bw) / 2;
      return <g key={d.label}>
        <rect x={x} y={base - h} width={bw} height={Math.max(h, d.value ? 2 : 0)} rx="3" fill="var(--teal)" />
        <text x={x + bw / 2} y={base - h - 5} textAnchor="middle" className="adm-chart-v">{d.value}</text>
        <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="adm-chart-l">{d.label}</text>
      </g>;
    })}
  </svg>;
}

function Empty({ children }: { children: string }) { return <p className="adm-empty">{children}</p>; }
function Pill({ status }: { status: string }) {
  const level = status === 'ok' ? 'ok' : status === 'error' ? 'bad' : status === 'pending' ? 'warn' : 'idle';
  return <span className={'adm-pill ' + level}>{status === 'ok' ? 'Done' : status === 'error' ? 'Problem' : status === 'pending' ? 'In progress' : 'Info'}</span>;
}

function healthOf(s: Snapshot, rtt: number) {
  const b = s.brain;
  const slow = (ms: number | null | undefined) => (ms != null && ms > 1500 ? 'warn' : 'ok') as Level;
  const lvl = (ok: boolean | null | undefined, ms: number | null | undefined, off: Level): Level => (ok == null ? 'idle' : ok ? slow(ms) : off);
  return [
    { name: 'Brain', level: (b.online ? 'ok' : 'bad') as Level, detail: b.online ? 'Up for ' + span(b.uptime_s) : b.error ?? 'Not reachable', ms: b.online ? rtt : null },
    { name: 'Speech to text', level: b.online ? lvl(b.stt?.ok, b.stt?.latency_ms, 'warn') : 'idle' as Level, detail: b.stt?.ok === false ? 'Down: the app uses its own recogniser' : b.stt?.ok ? 'Laptop GPU server answering' : 'No reading', ms: b.stt?.latency_ms },
    { name: 'AI model', level: b.online ? lvl(b.model?.ok, b.model?.latency_ms, 'bad') : 'idle' as Level, detail: b.model?.name ?? 'No reading', ms: b.model?.latency_ms },
    { name: 'Database', level: 'ok' as Level, detail: num(s.accounts.total) + ' accounts stored', ms: s.db_ms ?? null },
  ];
}

function Overview({ s, rtt }: { s: Snapshot; rtt: number }) {
  const b = s.brain, c = b.counters;
  const actions = Object.entries(c?.agent_actions ?? {});
  const errs = Object.values(c?.errors ?? {}).reduce((a, n) => a + n, 0);
  const tiles: [string, string, string?][] = [
    ['Accounts', num(s.accounts.total)], ['New today', num(s.accounts.signups_today)], ['Active sessions', num(s.accounts.active_sessions)],
    ['Chat turns', b.online ? num(c?.chat_turns) : '-'], ['Calls', b.online ? num(c?.call_turns) : '-'],
    ['Agent actions', b.online ? num(actions.reduce((a, [, n]) => a + n, 0)) : '-'], ['Errors', b.online ? num(errs) : '-', errs ? 'bad' : ''],
  ];
  return <>
    <ul className="adm-kpis" aria-label="Key numbers">
      {tiles.map(([k, v, tone]) => <li key={k} className={tone}><span>{k}</span><strong className="adm-num">{v}</strong></li>)}
    </ul>
    {!b.online && <p className="adm-banner" role="status">The brain is offline: {b.error} Account numbers below are still live; chat, call and agent figures need the brain.</p>}
    <div className="adm-grid2">
      <section className="adm-panel"><h2>Sign-ups, last 7 days</h2>
        <Bars label="Sign-ups per day" data={s.accounts.signups_7d_by_day.map((d) => ({ label: d.day.slice(5), value: d.count }))} /></section>
      <section className="adm-panel"><h2>Agent actions by kind</h2>
        {actions.length ? <Bars label="Agent actions by kind" data={actions.map(([k, v]) => ({ label: kind(k), value: v }))} />
          : <Empty>{b.online ? `No agent activity since the brain started at ${b.started_at ? clock(b.started_at) : 'start'}.` : 'Brain offline: no agent data.'}</Empty>}</section>
    </div>
    <section className="adm-panel"><h2>System health</h2>
      <ul className="adm-healths">{healthOf(s, rtt).map((h) => <Health key={h.name} {...h} />)}</ul></section>
  </>;
}

function Agents({ b }: { b: Brain }) {
  if (!b.online) return <section className="adm-panel"><h2>Agent activity</h2><Empty>Brain offline: no agent data.</Empty></section>;
  return <section className="adm-panel"><h2>Agent activity <small>last {b.events?.length ?? 0} events, newest first</small></h2>
    {b.events?.length ? <div className="adm-scroll"><table className="adm-table">
      <thead><tr><th scope="col">Time</th><th scope="col">Agent</th><th scope="col">Status</th><th scope="col">What happened</th></tr></thead>
      <tbody>{b.events.map((e, i) => <tr key={i}><td className="adm-num">{clock(e.at)}</td><td>{kind(e.kind)}</td><td><Pill status={e.status} /></td><td>{e.summary}</td></tr>)}</tbody>
    </table></div> : <Empty>{`No agent activity since the brain started at ${b.started_at ? clock(b.started_at) : 'start'}.`}</Empty>}</section>;
}

function Users({ s }: { s: Snapshot }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<AdminUser>();
  const all = s.console.users, needle = q.trim().toLowerCase();
  const rows = (needle ? all.filter((u) => u.name.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle)) : all).slice(0, 200);
  return <section className="adm-panel"><h2>Users <small>{rows.length} of {all.length} shown, newest first, unmasked</small></h2>
    <input className="adm-search" type="search" placeholder="Search by name or email" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
    {rows.length ? <div className="adm-scroll"><table className="adm-table">
      <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Phone</th><th scope="col">Created</th><th scope="col">Last sign-in</th>
        <th scope="col" className="r">Recent sign-ins</th><th scope="col" className="r">Sessions</th><th scope="col" className="r">Cases</th></tr></thead>
      <tbody>{rows.map((u) => <tr key={u.id} className="adm-click" tabIndex={0} onClick={() => setOpen(u)} onKeyDown={(e) => { if (e.key === 'Enter') setOpen(u); }}>
        <td>{u.name}</td><td className="adm-num">{u.email}</td><td className="adm-num">{u.phone || '-'}</td><td className="adm-num">{stamp(u.created_at)}</td>
        <td className="adm-num">{u.last_signin ? stamp(u.last_signin) : s.console.signins_recorded ? 'Never' : 'Not recorded'}</td>
        <td className="adm-num r">{num(u.signin_count)}</td><td className="adm-num r">{num(u.active_sessions)}</td><td className="adm-num r">on phone</td></tr>)}</tbody>
    </table></div> : <Empty>{all.length ? 'No user matches that search.' : 'No accounts have been created yet.'}</Empty>}
    {open && <Drawer title={open.name} email={open.email} onClose={() => setOpen(undefined)} fields={[
      ['Name', open.name], ['Email', open.email], ['Phone', open.phone || '-'], ['City', open.city || '-'], ['State', open.state || '-'], ['Bank', open.bank || '-'],
      ['Speech language', open.speech_lang || '-'], ['Created', stamp(open.created_at)], ['Last sign-in', open.last_signin ? stamp(open.last_signin) : '-'],
      ['Recent sign-ins', num(open.signin_count)], ['Active sessions', num(open.active_sessions)], ['Account id', open.id]]} />}</section>;
}

function ResetPassword({ email }: { email: string }) {
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 10) { setMsg('Use at least 10 characters.'); return; }
    setBusy(true); setMsg('');
    try { await adminResetPassword(email, pw); setPw(''); setMsg('Password reset. The user is signed out everywhere and can sign in with the new password.'); }
    catch (err) { setMsg(err instanceof Error ? err.message : 'Could not reset the password.'); }
    finally { setBusy(false); }
  };
  return <form className="adm-reset" onSubmit={submit}>
    <label htmlFor="adm-newpw"><strong>Reset password</strong></label>
    <input id="adm-newpw" className="adm-search" type="text" autoComplete="new-password" placeholder="New password (10+ characters)" value={pw} onChange={(e) => setPw(e.target.value)} />
    <button className="adm-btn" type="submit" disabled={busy}>{busy ? 'Resetting…' : 'Set new password'}</button>
    {msg && <p role="status">{msg}</p>}
  </form>;
}
function Drawer({ title, fields, onClose, email }: { title: string; fields: [string, string][]; onClose: () => void; email?: string }) {
  return <aside className="adm-drawer" role="dialog" aria-label={title + ' details'}>
    <header><h3>{title}</h3><button className="adm-btn ghost" onClick={onClose}>Close</button></header>
    <dl>{fields.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="adm-num">{v}</dd></div>)}</dl>
    {email && <ResetPassword key={email} email={email} />}
  </aside>;
}

function Signins({ s }: { s: Snapshot }) {
  const c = s.console;
  return <section className="adm-panel"><h2>Sign-in activity <small>newest first, up to 200</small></h2>
    <p className={'adm-banner' + (c.signins_recorded ? '' : ' bad')} role="status">{c.signins_note}</p>
    {c.signins.length ? <div className="adm-scroll"><table className="adm-table">
      <thead><tr><th scope="col">Time</th><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Device</th><th scope="col">Event</th></tr></thead>
      <tbody>{c.signins.map((e, i) => <tr key={i}><td className="adm-num">{stamp(e.at)}</td><td>{e.name}</td><td className="adm-num">{e.email}</td><td>{e.device}</td><td><span className="adm-pill ok">{e.result}</span></td></tr>)}</tbody>
    </table></div> : c.signins_recorded ? <Empty>No sign-ins recorded yet.</Empty> : null}</section>;
}

function Cases({ s }: { s: Snapshot }) {
  const c = s.console;
  return <section className="adm-panel"><h2>Cases</h2>
    <p className="adm-banner" role="status">{c.cases_note}</p>
    <p className="adm-empty">What the server does hold per person (bank, city, state, language) is under Users. What agents did across cases is under Agents and Outbox. Syncing cases to the server would be a separate change.</p></section>;
}

function Outbox({ b }: { b: Brain }) {
  if (!b.online) return <section className="adm-panel"><h2>Outbox</h2><Empty>Brain offline: no outbox data.</Empty></section>;
  const rows = (b.events ?? []).filter((e) => ['email', 'comms', 'ivr_call'].includes(e.kind));
  return <section className="adm-panel"><h2>Outbox <small>emails, bank comms and calls (demo mode), newest first</small></h2>
    {rows.length ? <div className="adm-scroll"><table className="adm-table">
      <thead><tr><th scope="col">Time</th><th scope="col">Kind</th><th scope="col">Status</th><th scope="col">What happened</th></tr></thead>
      <tbody>{rows.map((e, i) => <tr key={i}><td className="adm-num">{clock(e.at)}</td><td>{kind(e.kind)}</td><td><Pill status={e.status} /></td><td>{e.summary}</td></tr>)}</tbody>
    </table></div> : <Empty>No emails, bank comms or calls since the brain started. The brain keeps a fixed-wording event only, not message bodies.</Empty>}</section>;
}

function Accounts({ s }: { s: Snapshot }) {
  const a = s.accounts;
  return <>
    <ul className="adm-kpis" aria-label="Account numbers">
      {[['Accounts', num(a.total)], ['New today', num(a.signups_today)], ['Active sessions', num(a.active_sessions)], ['Sign-ins, 24 h', num(a.signins_24h)], ['Rate-limit hits, 1 h', num(s.rate_limit_hits_1h)]]
        .map(([k, v]) => <li key={k}><span>{k}</span><strong className="adm-num">{v}</strong></li>)}
    </ul>
    <section className="adm-panel"><h2>Newest accounts <small>emails are masked</small></h2>
      {a.recent_accounts.length ? <div className="adm-scroll"><table className="adm-table">
        <thead><tr><th scope="col">Email</th><th scope="col">Name</th><th scope="col">Created</th></tr></thead>
        <tbody>{a.recent_accounts.map((r, i) => <tr key={i}><td className="adm-num">{r.email}</td><td>{r.initial}.</td><td className="adm-num">{stamp(r.created_at)}</td></tr>)}</tbody>
      </table></div> : <Empty>No accounts have been created yet.</Empty>}</section>
  </>;
}

function System({ b }: { b: Brain }) {
  if (!b.online) return <section className="adm-panel"><h2>System</h2><Empty>Brain offline: no route or uptime data.</Empty></section>;
  const routes = Object.entries(b.latency ?? {}), errors = b.counters?.errors ?? {};
  return <>
    <ul className="adm-kpis" aria-label="Brain">
      {[['Uptime', span(b.uptime_s)], ['Started', b.started_at ? stamp(b.started_at) : '-'], ['Model', b.model?.name ?? '-'], ['Errors', num(Object.values(errors).reduce((a, n) => a + n, 0))]]
        .map(([k, v]) => <li key={k}><span>{k}</span><strong className="adm-num adm-small">{v}</strong></li>)}
    </ul>
    <section className="adm-panel"><h2>Route latency <small>since the brain started</small></h2>
      {routes.length ? <div className="adm-scroll"><table className="adm-table">
        <thead><tr><th scope="col">Route</th><th scope="col" className="r">Requests</th><th scope="col" className="r">Average</th><th scope="col" className="r">p95</th><th scope="col" className="r">Errors</th></tr></thead>
        <tbody>{routes.map(([r, v]) => <tr key={r}><td className="adm-num">{r}</td><td className="adm-num r">{num(v.count)}</td>
          <td className="adm-num r">{v.avg_ms == null ? '-' : v.avg_ms + ' ms'}</td><td className="adm-num r">{v.p95_ms == null ? '-' : v.p95_ms + ' ms'}</td>
          <td className={'adm-num r' + (errors[r] ? ' bad' : '')}>{num(errors[r] ?? 0)}</td></tr>)}</tbody>
      </table></div> : <Empty>{`No requests since the brain started at ${b.started_at ? clock(b.started_at) : 'start'}.`}</Empty>}</section>
  </>;
}

export default function AdminConsole() {
  const { profile, checked } = useAccount();
  const url = useUrl();
  const view = VIEWS.find(([v]) => new URLSearchParams(url.split('?')[1]).get('view') === v)?.[0] ?? 'overview';
  const [snap, setSnap] = useState<Snapshot>();
  const [rtt, setRtt] = useState(0);
  const [denied, setDenied] = useState(false);
  const [problem, setProblem] = useState('');
  const [at, setAt] = useState<Date>();
  const busy = useRef(false);
  useEffect(() => { document.title = 'Admin console · Turant'; void restore(); }, []);
  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const t0 = performance.now();
    try {
      setSnap(await adminSnapshot()); setRtt(Math.round(performance.now() - t0)); setAt(new Date()); setProblem('');
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setDenied(true);
      else setProblem(e instanceof Error ? e.message : 'Could not load.');
    } finally { busy.current = false; }
  }, []);
  const signedIn = !!profile;
  useEffect(() => {
    if (!signedIn || denied) return;
    void load();
    const tick = () => { if (!document.hidden) void load(); };
    const id = setInterval(tick, 10000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [signedIn, denied, load]);

  if (!checked && !profile) return <main className="adm adm-center"><p role="status">Opening the console…</p></main>;
  if (!profile) return <main className="adm adm-center"><div className="adm-box">
    <h1>Turant admin console</h1><p>Sign in with your team account to continue.</p>
    <Link className="adm-btn" href="/signin?from=admin">Sign in</Link></div></main>;
  if (denied) return <main className="adm adm-center"><div className="adm-box">
    <h1>Turant admin console</h1><p role="alert">This console is for the Turant team. Your account is not on the team list.</p>
    <Link className="adm-btn" href="/home">Back to the app</Link></div></main>;
  const nav = (v: string) => `/admin?view=${v}`;
  return <div className="adm">
    <aside className="adm-side">
      <Link className="adm-brand" href="/home"><img src="/head/mark.svg" alt="" width="28" height="28" />TURANT <span>Ops</span></Link>
      <nav aria-label="Console sections"><ul>{VIEWS.map(([v, name]) =>
        <li key={v}><a href={nav(v)} aria-current={view === v ? 'page' : undefined} onClick={(e) => { e.preventDefault(); navigate(nav(v)); }}>{name}</a></li>)}</ul></nav>
    </aside>
    <div className="adm-main">
      <header className="adm-top">
        <h1>{VIEWS.find(([v]) => v === view)![1]}</h1>
        <span className={'adm-live' + (problem ? ' stale' : '')}><span className="adm-pulse" aria-hidden />{problem ? 'Stale' : 'Live'}</span>
        <span className="adm-when" role="status">{at ? 'Refreshed ' + clock(at.toISOString()) : 'Loading…'}</span>
        <button className="adm-btn ghost" onClick={() => void load()}>Refresh</button>
      </header>
      <main className="adm-body">
        {problem && <p className="adm-banner bad" role="alert">{problem} Showing the last good reading.</p>}
        {!snap ? <p role="status">{problem ? '' : 'Loading the first reading…'}</p>
          : view === 'overview' ? <Overview s={snap} rtt={rtt} />
          : view === 'users' ? <Users s={snap} />
          : view === 'signins' ? <Signins s={snap} />
          : view === 'cases' ? <Cases s={snap} />
          : view === 'outbox' ? <Outbox b={snap.brain} />
          : view === 'agents' ? <Agents b={snap.brain} />
          : view === 'accounts' ? <Accounts s={snap} />
          : <System b={snap.brain} />}
      </main>
    </div>
  </div>;
}
