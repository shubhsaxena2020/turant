import { Link, navigate } from '../router';
import { intakeTopics } from '../lib/intakeTopics';
import { LibraryCard, useCaseLibrary } from '../components/CaseLibrary';
import { WarmIcon } from '../components/WarmIcon';

export function ReportHome({ name, onSpeak }: { name?: string; onSpeak: () => void }) {
  const { items } = useCaseLibrary();
  const latest = items?.find(item => item.record || item.report.status === 'ready');
  const caseUrl = latest && '/cases/' + encodeURIComponent(latest.report.id);
  return <main className="report-home">
    <header className="home-cap">
      <p>{name ? 'Hello, ' + name + '.' : 'Welcome to Turant.'}</p>
      <div className="home-illustration">
        <h1>Lost money?<br />Just <em>say</em> what happened.</h1>
        <button className="cream-pill" onClick={onSpeak}><WarmIcon name="speak" />Start speaking</button>
      </div>
    </header>
    <div className="home-stack">
      <section aria-labelledby="topic-title">
        <h2 id="topic-title">What happened?</h2>
        <div className="category-grid">{intakeTopics.map(topic =>
          <Link key={topic.id} className="category-tile" href={'/report?view=intake&topic=' + topic.id}>
            <WarmIcon name={topic.icon} /><span>{topic.label}</span>
          </Link>)}</div>
      </section>
      {!!items?.length && <section aria-labelledby="recent-title">
        <div className="warm-section-head"><h2 id="recent-title">Your cases</h2>
          <Link href="/cases">View all <WarmIcon name="arrow" /></Link></div>
        <div className="recent-cases">{items.slice(0, 2).map(item =>
          <LibraryCard key={item.report.id} item={item} compact
            onOpen={() => navigate('/cases/' + encodeURIComponent(item.report.id) + '?view=detail')} />)}</div>
      </section>}
      <a href="tel:1930" className="hour-banner">
        <h2>First hour matters</h2>
        <span className="cream-pill"><WarmIcon name="phone" />Call 1930</span>
      </a>
      <section aria-labelledby="next-title">
        <h2 id="next-title">Next steps</h2>
        <div className="next-rows">
          <Link href={caseUrl ? caseUrl + '?view=plan' : '/report?view=evidence'}><i><WarmIcon name="plan" /></i>
            {caseUrl ? 'View recovery plan' : 'Review payment evidence'}<WarmIcon name="arrow" /></Link>
          <Link href={caseUrl ? caseUrl + '?view=complaint' : '/report?view=type'}><i><WarmIcon name="paper" /></i>
            {caseUrl ? 'Review complaint draft' : 'Type a report'}<WarmIcon name="arrow" /></Link>
        </div>
      </section>
    </div>
  </main>;
}

export function QuickActions({ home, cases, speak, micBusy, account, signedIn, onSpeak }: {
  home: boolean; cases: boolean; speak: boolean; micBusy: boolean; account: boolean; signedIn: boolean; onSpeak: () => void;
}) {
  return <nav className="mobile-actions warm-nav" aria-label="Quick actions">
    <Link href="/report?view=home" aria-current={home ? 'page' : undefined}><WarmIcon name="home" />Home</Link>
    <Link href="/cases" aria-current={cases ? 'page' : undefined}><WarmIcon name="cases" />My cases</Link>
    <button type="button" aria-label={speak ? 'Report microphone' : 'Start speaking'} aria-pressed={speak ? micBusy : undefined}
      aria-current={speak ? 'page' : undefined} onClick={onSpeak}>
      <span className="raised-mic"><WarmIcon name="speak" /></span>Speak</button>
    <a href="tel:1930" data-testid="call-1930-top"><WarmIcon name="phone" />Call 1930</a>
    <Link href={signedIn ? '/profile' : '/signin'} aria-current={account ? 'page' : undefined}>
      <WarmIcon name="profile" />Profile</Link>
  </nav>;
}
