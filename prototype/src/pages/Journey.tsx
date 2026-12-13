import { useEffect, useRef, useState } from 'react';
import { headState, previewFace } from '../head/activity';
import { Link } from '../router';
import { loadReports } from '../lib/storage';
import { loadCase, onCaseChange } from '../lib/caseStore';
import { currentRevision, nextAction } from '../lib/case';
import { planNext } from '../lib/missionCommands';
import { UrgentContacts } from '../components/MissionPanel';
import { displayValue } from '../lib/outputs';
import { t } from '../i18n/strings';
import type { Profile } from '../lib/account';
import type { Report } from '../lib/report';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
gsap.registerPlugin(SplitText);
export const INTRO = 'https://turant-intro.vercel.app/';
export const PRIVACY = t('en-IN', 'privacyNote');
export function Title({ lead, accent }: { lead: string; accent: string }) {
  const el = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const split = SplitText.create(el.current!, { type: 'words', tag: 'span', aria: 'auto' });
    const tween = gsap.from(split.words, {
      y: 10,
      opacity: 0.2,
      duration: 0.36,
      stagger: 0.045,
      clearProps: 'transform,opacity',
    });
    return () => {
      tween.kill();
      split.revert();
    };
  }, [lead, accent]);
  return (
    <h1 className="title" ref={el}>
      {lead} <em>{accent}</em>
    </h1>
  );
}
export const ReportLink = ({ welcome = false }) => (
  <Link href="/report" className="action">
    {welcome ? 'Report a fraud now' : 'Report a fraud'} <span aria-hidden="true">↗</span>
  </Link>
);
type Item = { report: Report; next: string | null };
function useOpenCases() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    let seq = 0;
    async function read() {
      const id = ++seq,
        reports = await loadReports();
      const all = await Promise.all(
        reports.map(async (report) => {
          const c = await loadCase(report.id);
          return {
            report: c ? {...report, fields:currentRevision(c).fields} : report,
            next: c
              ? currentRevision(c).ledger ? planNext(c).reason : c.followUp || nextAction(c)
              : report.status === 'draft'
                ? 'Finish your report'
                : 'Review your complaint',
          };
        }),
      );
      if (id === seq) setItems(all.filter((i) => i.next));
    }
    void read();
    const off = onCaseChange(read);
    return () => {
      seq++;
      off();
    };
  }, []);
  return items;
}
function CaseLink({ item, welcome = false }: { item: Item; welcome?: boolean }) {
  const r = item.report;
  return (
    <Link className="case-row" href={'/cases/' + encodeURIComponent(r.id)}>
      <span>
        <strong>
          {welcome ? 'Continue your report' : displayValue('amount', r.fields, 'en-IN') || 'Local report'}
        </strong>
        {!!r.sample && ' · DEMO (fictional)'}
        <small>{item.next}</small>
      </span>
      <span aria-hidden>↗</span>
    </Link>
  );
}
export function Welcome({ profile }: { profile: Profile | null }) {
  const items = useOpenCases();
  const [preview,setPreview] = useState<number | null>(null);
  return (
    <main className="page welcome">
      <p className="kicker">
        <i /> Fraud reporting
      </p>
      <Title lead="Lost money to a" accent="scam?" />
      <p className="lead">Tell Turant what happened. Get the words to call 1930 and write your complaint.</p>
      <ReportLink welcome />
      <UrgentContacts />
      <p className="account-note">No account needed.</p>
      {profile ? (
        <Link className="under" href="/home">
          Continue as {profile.name} →
        </Link>
      ) : (
        <div className="inline-links">
          <Link href="/signin">Sign in</Link>
          <Link href="/signup">Create account</Link>
        </div>
      )}
      <div className="preview-steps" role="group" aria-label="Preview the reporting steps">
        {['Speak','Check','Report'].map((name,i) => (
          <button key={name} type="button" data-tilt aria-pressed={preview===i}
            onClick={() => {setPreview(i); previewFace(i+1);}}>
            <img src={'/head/mode-'+(i+1)+'.webp'} alt="" />
            <span>{name}</span>
          </button>
        ))}
      </div>
      {items[0] && <CaseLink item={items[0]} welcome />}
      <p className="privacy">{PRIVACY}</p>
    </main>
  );
}
export function Home({ profile: p }: { profile: Profile }) {
  const items = useOpenCases(),
    filled = [p.name, p.phone, p.city, p.state, p.bank, p.speech_lang].filter(Boolean).length;
  return (
    <main className="page dashboard">
      <p className="kicker">
        <i /> Account home
      </p>
      <Title lead="Hello," accent={p.name + '.'} />
      <ReportLink />
      <section className="group">
        <h2>Open cases</h2>
        {items.length ? (
          items.map((item) => <CaseLink key={item.report.id} item={item} />)
        ) : (
          <p>You have no open cases on this phone.</p>
        )}
        <Link className="under" href="/cases">
          My cases →
        </Link>
      </section>
      <section className="group profile-summary">
        <svg viewBox="0 0 72 72" className="profile-ring" aria-hidden>
          <circle cx="36" cy="36" r="30" fill="none" stroke="#47394f" strokeWidth="5"/>
          <circle className="completion-arc" cx="36" cy="36" r="30" fill="none" stroke="#c3a0e8" strokeWidth="5" strokeLinecap="round"
            pathLength="6" strokeDasharray={filled+' 6'} transform="rotate(-90 36 36)"/>
          <text x="36" y="41" textAnchor="middle" fill="currentColor" fontSize="15">{Math.round(filled/6*100)}%</text>
        </svg>
        <h2>Your profile</h2>
        <p>{filled} of 6 details filled in</p>
        <progress className="sr-only" value={filled} max={6} aria-label="Profile completeness" />
        <Link href="/profile" className="under">
          Edit profile →
        </Link>
      </section>
      <nav className="inline-links">
        <Link href="/dashboard">Your dashboard</Link>
        <a href="tel:1930">Call 1930</a>
        <a href="https://cybercrime.gov.in">Cybercrime portal ↗</a>
        <a href={INTRO + '#how'}>How Turant works ↗</a>
      </nav>
    </main>
  );
}
export function Missing({ local = false }: { local?: boolean }) {
  useEffect(() => {
    headState.searching=true;
    return () => {headState.searching=false;};
  },[]);
  return (
    <main className="page missing">
      <p className="kicker">404</p>
      <Title lead={local ? 'Case' : 'Page'} accent="missing." />
      <p>{local ? 'This report could not be found on this phone.' : 'There is no Turant page at this address.'}</p>
      <div className="inline-links">
        <Link href="/">Welcome</Link>
        <Link href="/cases">My cases</Link>
        <Link href="/report">Start a report</Link>
      </div>
    </main>
  );
}
