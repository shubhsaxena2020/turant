import { useCallback, useEffect, useRef, useState } from 'react';
import { LANGS } from '../i18n/strings';
import type { Profile } from '../lib/account';
import { onCaseChange } from '../lib/caseStore';
import { dashboardTotals, filterCases, type CaseFilter, type DashboardCase } from '../lib/dashboard';
import { includeCase, readDashboard } from '../lib/dashboardDevice';
import { formatMoney } from '../lib/format';
import type { SessionEntry } from '../lib/sessionLog';
import { Link } from '../router';
import { DashboardAccount, DashboardPrivacy, localTime } from './DashboardAccount';
import { ReportLink, Title } from './Journey';

type DeviceData = Awaited<ReturnType<typeof readDashboard>>;
const unknown = 'Not recorded yet';

function Outcomes({ totals }: { totals: ReturnType<typeof dashboardTotals> }) {
  const steps = totals.done + totals.left + totals.skipped;
  const amounts = [
    ['Reported lost', totals.lost.map(v => formatMoney(v.amount, v.currency)).join(' · ')],
    ['Recovered', totals.recovered === null ? '' : formatMoney(totals.recovered)],
    ['Blocked', totals.blocked],
    ['Held', totals.held],
  ] as const;
  return <section className="group" aria-labelledby="outcomes-heading" id="dashboard-outcomes">
    <h2 id="outcomes-heading">Savings and outcomes</h2>
    <p className="hint">Based on {totals.cases} {totals.cases === 1 ? 'case' : 'cases'} on this device.</p>
    <dl className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
      {amounts.map(([label, value]) => <div key={label} className="min-w-0 rounded-xl border border-lilac/25 bg-lilac/5 p-3 sm:p-5">
        <dt className="text-label">{label}</dt>
        <dd className={value ? 'mt-2 break-words font-display text-display tabular-nums' : 'mt-3 text-sm opacity-80'}>{value || unknown}</dd>
      </div>)}
    </dl>
    {!!totals.missingAmounts && <p className="hint mt-2">{totals.missingAmounts} {totals.missingAmounts === 1 ? 'case has' : 'cases have'} no recorded loss amount.</p>}
    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      <div><h3 className="font-semibold">Reporting steps</h3>
        {steps ? <>
          <p>{totals.done} done · {totals.left} left{totals.skipped ? ' · ' + totals.skipped + ' skipped' : ''}</p>
          <div className="my-2 h-2 overflow-hidden rounded-full bg-lilac/20" role="progressbar" aria-label="Reporting steps done"
            aria-valuemin={0} aria-valuemax={steps} aria-valuenow={totals.done}>
            <div className="h-full bg-violet" style={{ width: (100 * totals.done / steps) + '%' }} />
          </div>
        </> : <p>No reporting steps recorded.</p>}
      </div>
      <div><h3 className="font-semibold">Follow-ups due</h3><p>{totals.followUps === 0 ? 'No outstanding follow-ups recorded' :
        totals.followUps + (totals.followUps === 1 ? ' case needs' : ' cases need') + ' follow-up'}</p></div>
    </div>
  </section>;
}

function Cases({ cases, owner, included, onInclude }: {
  cases: DashboardCase[]; owner: string | null; included: Set<string>; onInclude: (id: string, include: boolean) => void;
}) {
  const [filter, setFilter] = useState<CaseFilter>('All');
  const [query, setQuery] = useState('');
  const shown = filterCases(cases, filter, query);
  return <section className="group" id="dashboard-cases" aria-labelledby="cases-heading">
    <h2 id="cases-heading">Cases on this device</h2>
    <div className="form">
      <label>Search by bank or amount<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
    </div>
    <div className="my-3 flex flex-wrap gap-2" role="group" aria-label="Case status">
      {(['All', 'Open', 'Done'] as const).map(f => <button key={f} aria-pressed={f === filter}
        className={'min-h-11 rounded-full border px-4 text-label ' + (filter === f ? 'border-lilac bg-lilac text-ink' : 'border-lilac/40')}
        onClick={() => setFilter(f)}>{f}</button>)}
    </div>
    {!shown.length ? <p role="status">{cases.length ? 'No cases match this search and filter.' : 'No cases saved on this device.'}</p> :
      <ul>{shown.map(c => <li key={c.id} className="mb-3">
        <Link href={'/cases/' + encodeURIComponent(c.id)} className="case-row">
          <span className="min-w-0 break-words">
            <small>{c.sample ? 'Fictional sample · ' : ''}{c.status} · Opened {new Date(c.created).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</small>
            <strong className="block font-display text-title">{c.amount === null ? 'Amount not recorded yet' : formatMoney(c.amount, c.currency)}</strong>
            <span>{c.banks.join(', ') || 'Bank not recorded yet'}</span>
            <small>{c.next}</small>
          </span><span aria-hidden="true">↗</span>
        </Link>
        {owner && !c.sample && !c.owner &&
          <label className="check text-sm"><input type="checkbox" checked={included.has(c.id)}
            onChange={e => onInclude(c.id, e.target.checked)} />Include this guest or older case in my totals</label>}
        {owner && c.owner && c.owner !== owner && <small>Saved under another account on this device.</small>}
      </li>)}</ul>}
  </section>;
}

function duration(s: SessionEntry) {
  if (s.ended === null) return 'End time not recorded yet';
  const seconds = Math.floor((s.ended - s.started) / 1000);
  return seconds < 60 ? seconds + ' sec' : Math.floor(seconds / 60) + ' min ' + seconds % 60 + ' sec';
}

function Sessions({ sessions }: { sessions: SessionEntry[] }) {
  return <section className="group" aria-labelledby="sessions-heading" id="dashboard-sessions">
    <h2 id="sessions-heading">Session history</h2>
    {!sessions.length ? <p>No sessions recorded here yet.</p> : <ul className="divide-y divide-lilac/25">
      {sessions.map(s => <li key={s.id} className="py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <strong>{s.mode}</strong><time className="text-sm" dateTime={new Date(s.started).toISOString()}>{localTime(s.started)}</time>
        </div>
        <p>{duration(s)} · {s.turns} {s.turns === 1 ? 'turn' : 'turns'}</p>
        <p>Session languages · {s.languages.map(code => LANGS.find(l => l.code === code)?.english ?? code).join(', ') || unknown}</p>
        <p className="hint">{s.results.length ? s.results.join(' · ') : 'No output recorded'}</p>
      </li>)}
    </ul>}
  </section>;
}

export function Dashboard({ profile, online, checked }: { profile: Profile | null; online: boolean; checked: boolean }) {
  const owner = profile?.id ?? null;
  const [data, setData] = useState<DeviceData>();
  const [error, setError] = useState('');
  const seq = useRef(0);
  const refresh = useCallback(() => {
    const n = ++seq.current;
    void readDashboard(owner).then(result => {
      if (seq.current === n) { setData(result); setError(''); }
    }, () => {
      if (seq.current === n) { setData(undefined); setError('Could not read all device records. Check browser storage and retry.'); }
    });
  }, [owner]);
  useEffect(() => {
    refresh();
    const off = onCaseChange(refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    return () => { seq.current++; off(); window.removeEventListener('focus', refresh); window.removeEventListener('storage', refresh); };
  }, [refresh]);
  function include(id: string, selected: boolean) {
    if (!owner) return;
    try {
      includeCase(owner, id, selected);
      setData(prev => {
        if (!prev) return prev;
        const included = new Set(prev.included);
        if (selected) included.add(id);
        else included.delete(id);
        return { ...prev, included };
      });
      refresh();
    }
    catch { setError('This browser could not save your selection.'); }
  }
  return <main className="page light dashboard min-h-screen [&_section]:scroll-mt-20">
    <div className="mx-auto max-w-6xl">
      <p className="kicker"><i />{profile?.name ?? 'Guest'} · Turant</p>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <Title lead="Your" accent="dashboard." /><ReportLink />
      </div>
      {!profile && checked && <p className="mt-3">You’re viewing cases on this device as a guest. <Link className="under" href="/signin?from=dashboard">Sign in</Link></p>}
      <nav className="mt-3 flex flex-wrap gap-x-2 text-label underline underline-offset-4 sm:gap-x-6 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center" aria-label="Dashboard sections">
        <a href="#dashboard-outcomes">Outcomes</a><a href="#dashboard-cases">Cases</a>
        <a href="#dashboard-sessions">Sessions</a><a href="#dashboard-profile">Profile</a><a href="#dashboard-privacy">Privacy</a>
      </nav>
      {error && <p role="alert" className="mt-4">{error} <button className="under" onClick={refresh}>Retry</button></p>}
      {!data && !error && <p role="status">Reading device records…</p>}
      {data && (data.complete ? <Outcomes totals={dashboardTotals(data.cases, owner, data.included)} /> :
        <section className="group" id="dashboard-outcomes"><h2>Savings and outcomes</h2>
          <p role="status">Confirmed case storage is unavailable. You can open available reports below. Totals need the saved cases.</p>
          <button className="under" onClick={refresh}>Retry device storage</button>
        </section>)}
      <div className="grid gap-x-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0">{data && <>
          <Cases cases={data.cases} owner={owner} included={data.included} onInclude={include} />
          <Sessions sessions={data.sessions} />
        </>}</div>
        <div className="min-w-0">
          <DashboardAccount profile={profile} checked={checked} online={online} />
          <DashboardPrivacy profile={profile} online={online} refresh={refresh} />
        </div>
      </div>
    </div>
  </main>;
}
