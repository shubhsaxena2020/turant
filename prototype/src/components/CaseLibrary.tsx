import { useCallback, useEffect, useState } from 'react';
import { hasReportDetails, type Report } from '../lib/report';
import { loadReports } from '../lib/storage';
import { loadCase, onCaseChange } from '../lib/caseStore';
import { currentRevision, nextAction, type CaseRecord } from '../lib/case';
import { missionSteps, planNext } from '../lib/missionCommands';
import { displayValue } from '../lib/outputs';
import { formatDateTime } from '../lib/format';
import { intakeTopic } from '../lib/intakeTopics';
import paymentPhoto from '../assets/warm/payment.webp';
import cardPhoto from '../assets/warm/card.webp';

export type LibraryItem = { report: Report; record: CaseRecord | null };

export function useCaseLibrary() {
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [generation, setGeneration] = useState(0);
  const refresh = useCallback(() => setGeneration(n => n + 1), []);
  useEffect(() => onCaseChange(refresh), [refresh]);
  useEffect(() => {
    let active = true;
    void loadReports().then(async reports => {
      const visible = reports.filter(r => hasReportDetails(r) || r.status === 'ready');
      const list = await Promise.all(visible.map(async report => ({ report, record: await loadCase(report.id) })));
      if (active) setItems(list);
    });
    return () => { active = false; };
  }, [generation]);
  return { items, refresh };
}

export function caseSummary({ report, record }: LibraryItem) {
  const rev = record && currentRevision(record);
  const fields = rev?.fields ?? report.fields;
  const plan = record && rev?.ledger ? planNext(record) : null;
  const pending = plan?.reason ?? (record ? record.followUp || nextAction(record) : null);
  const done = record && (plan ? missionSteps(record).every(s => s.state === 'reported' || s.state === 'reference_recorded') : !pending);
  const status = record ? (done ? 'Done' : 'Open') : report.status === 'draft' ? 'Draft' : 'Ready';
  const topic = intakeTopic(report.intakeTopic);
  const kind = topic?.label ?? (fields.suspectUpi ? 'UPI payment' : displayValue('scamType', fields, 'en-IN')) ?? 'Payment report';
  return { fields, next: done ? null : pending, status, kind, amount: displayValue('amount', fields, 'en-IN') ?? 'Amount pending',
    bank: displayValue('bank', fields, 'en-IN'), photo: topic?.id === 'card' ? cardPhoto : paymentPhoto };
}

export function LibraryCard({ item, compact, onOpen }: { item: LibraryItem; compact?: boolean; onOpen: () => void }) {
  const { report, record } = item;
  const { amount, bank, kind, next, status, photo } = caseSummary(item);
  return <button type="button" className={'library-card history-card' + (compact ? ' compact' : '')} onClick={onOpen}>
    <img src={photo} alt="" />
    <span className="library-copy">
      <span className="library-top"><span>{kind}</span><span className="case-status" data-status={status}>{status}</span></span>
      <strong>{amount}{compact && bank && <small> · {bank}</small>}</strong>
      <span className="library-meta">{report.sample && 'Fictional · '}{!compact && bank && bank + ' · '}
        {compact ? new Date(report.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : formatDateTime(report.updatedAt, 'en-IN')}</span>
      {!compact && record && <span className="library-next" data-testid={'history-case-' + report.id}>Version {record.currentRev} · {next ?? 'All steps done'}</span>}
    </span>
  </button>;
}
