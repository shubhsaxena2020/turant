import { deleteAllReports } from '../lib/storage';
import { deleteAllCases } from '../lib/caseStore';
import type { Report } from '../lib/report';
import type { UI } from '../ui';
import { LibraryCard, useCaseLibrary } from '../components/CaseLibrary';
import { WarmIcon } from '../components/WarmIcon';
import { Link } from '../router';

export function HistoryScreen(props: { ui: UI; onOpen: (r: Report) => void; onDeleted: () => void }) {
  const { t } = props.ui;
  const { items, refresh } = useCaseLibrary();
  return <main className="case-library warm-page page-in">
    <header className="warm-cap">
      <p className="cap-label">Saved on this phone</p>
      <h1>Your cases</h1><p>Your saved reports, newest first.</p>
    </header>
    <div className="warm-stack">
      {items && (items.length ? <section>
        <div className="warm-section-head"><h2>{items.length} saved {items.length === 1 ? 'case' : 'cases'}</h2>
          <WarmIcon name="cases" /></div>
        <div className="library-list">{items.map(item =>
          <LibraryCard key={item.report.id} item={item} onOpen={() => props.onOpen(item.report)} />)}</div>
      </section> : <section className="empty-library"><WarmIcon name="cases" /><h2>{t('noReports')}</h2></section>)}
      <Link className="quiet-button" href="/report?view=intake"><WarmIcon name="speak" />Report a new loss</Link>
      {!!items?.length && <button className="link-quiet" onClick={async () => {
        if (!window.confirm(t('deleteConfirm'))) return;
        await deleteAllReports();
        await deleteAllCases();
        refresh();
        props.onDeleted();
      }}>{t('deleteAll')}</button>}
    </div>
  </main>;
}
