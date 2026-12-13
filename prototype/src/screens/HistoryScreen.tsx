import { useEffect, useState } from 'react';
import { hasReportDetails, type Report } from '../lib/report';
import { deleteAllReports, loadReports } from '../lib/storage';
import { displayValue } from '../lib/outputs';
import { formatDateTime } from '../lib/format';
import type { UI } from '../ui';
import { currentRevision, nextAction, type CaseRecord } from '../lib/case';
import { deleteAllCases, loadCase } from '../lib/caseStore';

/** Past complaints: a plain list with hairlines. */
export function HistoryScreen(props: { ui: UI; onOpen: (r: Report) => void; onDeleted: () => void }) {
  const { ui } = props;
  const { t } = ui;
  const [list, setList] = useState<Report[] | null>(null);
  const [cases, setCases] = useState<Record<string, CaseRecord>>({});
  useEffect(() => {
    void loadReports().then(async (all) => {
      const shown = all.filter((r) => hasReportDetails(r) || r.status === 'ready');
      setList(shown);
      const found = await Promise.all(shown.map((r) => loadCase(r.id)));
      const byId: Record<string, CaseRecord> = {};
      found.forEach((c) => {
        if (c) byId[c.id] = c;
      });
      setCases(byId);
    });
  }, []);

  return (
    <main className="flex-1 px-5 pt-4 page-in">
      <h1 className="text-display font-display">{t('pastReports')}</h1>
      <p className="mt-1 text-label text-muted">{t('privacyNote')}</p>
      {list && list.length === 0 ? <p className="mt-8 text-lg text-body">{t('noReports')}</p> : null}
      <div className="rows mt-6">
        {(list ?? []).map((r) => (
          <button key={r.id} data-tilt className="history-card flex w-full items-center gap-4 py-5 text-left" onClick={() => props.onOpen(r)}>
            <span className="flex-1 min-w-0">
              <span className="block text-title font-display tabular-nums">{r.sample && 'DEMO · Fictional · '}{displayValue('amount', cases[r.id] ? currentRevision(cases[r.id]).fields : r.fields, ui.lang) ?? '—'}</span>
              <span className="block text-label text-muted">{formatDateTime(r.updatedAt, ui.lang)}</span>
              {cases[r.id] ? (
                <span className="mt-1 block text-label text-body" data-testid={`history-case-${r.id}`}>
                  Version {cases[r.id].currentRev} · {nextAction(cases[r.id]) ?? 'All steps done'}
                </span>
              ) : null}
            </span>
            <span className={`text-label font-semibold ${r.status === 'ready' ? 'text-ok' : 'text-amber'}`}>
              {r.status === 'ready' ? t('statusReady') : t('statusDraft')}
            </span>
          </button>
        ))}
      </div>
      {list && list.length ? (
        <button
          className="link-quiet mt-6 !text-[#ffac9a]"
          onClick={async () => {
            if (!window.confirm(t('deleteConfirm'))) return;
            await deleteAllReports();
            await deleteAllCases();
            setList([]);
            setCases({});
            props.onDeleted();
          }}
        >
          {t('deleteAll')}
        </button>
      ) : null}
    </main>
  );
}
