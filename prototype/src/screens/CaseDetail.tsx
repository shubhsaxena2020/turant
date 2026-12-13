import { caseSummary, type LibraryItem } from '../components/CaseLibrary';
import { WarmIcon } from '../components/WarmIcon';
import { formatDateTime } from '../lib/format';
import { displayValue } from '../lib/outputs';
import { STEP_LABEL, stepStatusText } from '../lib/case';
import { Link } from '../router';

export function CaseDetail({ item }: { item: LibraryItem }) {
  const { report, record } = item;
  const { fields, amount, bank, kind, status, next } = caseSummary(item);
  const url = '/cases/' + encodeURIComponent(report.id);
  const ready = !!record || report.status === 'ready';
  const outcomes = record?.steps.filter(s => s.at && s.status !== 'todo').sort((a, b) => a.at!.localeCompare(b.at!)) ?? [];
  return <main className="case-detail warm-page page-in">
    <header className="warm-cap"><p className="cap-label">{report.sample ? 'Fictional case' : 'Case file'} · {kind}</p>
      <h1>Case details</h1><p>Saved on this phone</p></header>
    <div className="warm-stack">
      <section className="payment-slip">
        <div className="library-top"><span className="cap-label">Reported payment</span><span className="case-status" data-status={status}>{status}</span></div>
        <h2>{amount}{bank && <small> · {bank}</small>}</h2>
        <p>{displayValue('time', fields, 'en-IN') ?? 'Saved ' + formatDateTime(report.updatedAt, 'en-IN')}</p>
      </section>
      {(fields.suspectUpi || fields.utr) && <section><h2>Money trail</h2><dl className="receipt-fields">
        {fields.suspectUpi && <div><dt>Payee UPI ID</dt><dd>{fields.suspectUpi.value}</dd></div>}
        {fields.utr && <div><dt>Transaction ID / UTR</dt><dd>{displayValue('utr', fields, 'en-IN')}</dd></div>}
      </dl></section>}
      <section><h2>Case timeline</h2><ol className="case-timeline">
        <li><strong>Report started</strong><small>{formatDateTime(report.createdAt, 'en-IN')}</small></li>
        {outcomes.slice(-2).map(s => <li key={s.key}><strong>{STEP_LABEL[s.key]}</strong>
          <small>{stepStatusText(s)} · {formatDateTime(s.at!, 'en-IN')}</small></li>)}
        {next && <li className="next-event"><strong>Next step</strong><small>{next}</small></li>}
      </ol></section>
      <Link className="action" href={url + (ready ? '?view=plan' : '')}>
        {ready ? 'View recovery plan' : 'Continue your report'}<WarmIcon name="arrow" /></Link>
      {ready && <Link className="quiet-button" href={url + '?view=complaint'}>Review complaint draft</Link>}
      {!!record?.events.length && <details className="full-history"><summary>Full case history</summary>
        <ol className="case-timeline">{record.events.map((event, i) =>
          <li key={i}><strong>{event.text}</strong><small>{formatDateTime(event.at, 'en-IN')}</small></li>)}</ol>
      </details>}
    </div>
  </main>;
}
