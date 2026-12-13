import { currentRevision, nextAction, stepOpen, type CaseRecord } from './case';
import { formatMoney } from './format';
import { missionSteps, planNext } from './missionCommands';
import { disputed, missionTotals } from './missionLedger';
import { hasReportDetails, type Report } from './report';

export interface DashboardCase {
  id: string;
  owner?: string;
  sample: boolean;
  created: string;
  status: 'Open' | 'Done';
  next: string;
  banks: string[];
  amount: number | null;
  currency: string;
  recovered: number | null;
  done: number;
  left: number;
  skipped: number;
  followUp: boolean;
}

function summarize(report?: Report, record?: CaseRecord): DashboardCase {
  const rev = record && currentRevision(record);
  const fields = rev?.fields ?? report!.fields;
  const rows = rev?.ledger?.transactions ?? [];
  const debits = rows.filter(disputed);
  const totals = missionTotals(rows);
  const raw = fields.amount?.value;
  const stated = raw === undefined || String(raw).trim() === '' ? NaN : Number(raw);
  const amount = rows.length ? (debits.length ? totals.grossMinor / 100 : null)
    : Number.isFinite(stated) && stated >= 0 ? stated : null;
  const banks = [...new Set(debits.map(r => r.bank).filter((b): b is string => !!b))];
  if (!banks.length && fields.bank?.value) banks.push(String(fields.bank.value));

  let done = 0, left = 0, skipped = 0, followUp = false;
  let next: string | null = report?.status === 'ready' ? 'Review your complaint' : 'Finish your report';
  if (record) {
    const corrected = record.followUp && record.steps.some(s => s.usedRev !== undefined && s.usedRev < record.currentRev);
    if (rev?.ledger) {
      const steps = missionSteps(record);
      for (const s of steps) {
        if (s.state === 'skipped') skipped++;
        else if (s.state === 'reported' || s.state === 'reference_recorded') done++;
        else left++;
      }
      const plan = planNext(record);
      const pendingReview = rows.some(r => r.decision === 'pending');
      next = pendingReview && plan.question ? plan.question : plan.step || left ? plan.reason : null;
      followUp = plan.step?.recipient.channel === 'followup' ||
        (plan.step?.state === 'reported' && !plan.step.recipient.reference) ||
        steps.some(s => s.state === 'reported' && !s.recipient.reference &&
          (s.recipient.channel === 'call1930' || s.recipient.channel === 'portal'));
    } else {
      left = record.steps.filter(stepOpen).length;
      done = record.steps.length - left;
      next = nextAction(record);
      followUp = record.steps.some(s => s.status === 'called_pending');
    }
    if (corrected) {
      next = record.followUp!;
      followUp = true;
    }
  }
  return {
    id: record?.id ?? report!.id,
    owner: record?.ownerId ?? report?.ownerId,
    sample: !!(report?.sample || record?.sample || Object.values(fields).some(f => f?.source === 'sample')),
    created: report?.createdAt ?? record!.revisions[0].at,
    status: next ? 'Open' : 'Done', next: next ?? 'All reporting steps reviewed',
    banks, amount, currency: rows.length ? 'INR' : fields.amount?.currency || 'INR',
    recovered: totals.recoveredMinor > 0 ? totals.recoveredMinor / 100 : null,
    done, left, skipped, followUp,
  };
}

/** The report index can contain unconfirmed drafts, and a saved revision can outlive its report. */
export function dashboardCases(reports: Report[], records: CaseRecord[]) {
  const byId = new Map(records.map(c => [c.id, c]));
  const cases: DashboardCase[] = [];
  for (const report of reports) {
    const record = byId.get(report.id);
    if (record || report.status === 'ready' || hasReportDetails(report)) cases.push(summarize(report, record));
    byId.delete(report.id);
  }
  for (const record of byId.values()) cases.push(summarize(undefined, record));
  return cases.sort((a, b) => b.created.localeCompare(a.created) || a.id.localeCompare(b.id));
}

export type CaseFilter = 'All' | 'Open' | 'Done';
export function filterCases(cases: DashboardCase[], filter: CaseFilter, query: string) {
  const normalize = (s: string) => s.trim().toLowerCase().replace(/[,\s]/g, '');
  const q = normalize(query);
  return cases.filter(c => {
    if (filter !== 'All' && c.status !== filter) return false;
    const terms = [...c.banks];
    if (c.amount !== null) terms.push(String(c.amount), formatMoney(c.amount, c.currency), c.currency + c.amount);
    return !q || terms.some(s => normalize(s).includes(q));
  });
}

export function dashboardTotals(cases: DashboardCase[], accountId: string | null, included = new Set<string>()) {
  const own = cases.filter(c => !c.sample && (c.owner ? c.owner === accountId : !accountId || included.has(c.id)));
  const lost = new Map<string, number>();
  let recoveredMinor = 0, done = 0, left = 0, skipped = 0, followUps = 0, missingAmounts = 0;
  for (const c of own) {
    if (c.amount === null) missingAmounts++;
    else lost.set(c.currency, (lost.get(c.currency) ?? 0) + Math.round(c.amount * 100));
    recoveredMinor += Math.round((c.recovered ?? 0) * 100);
    done += c.done;
    left += c.left;
    skipped += c.skipped;
    if (c.followUp) followUps++;
  }
  return {
    cases: own.length, missingAmounts, lost: [...lost].map(([currency, minor]) => ({ currency, amount: minor / 100 })),
    recovered: recoveredMinor ? recoveredMinor / 100 : null,
    blocked: null, held: null, done, left, skipped, followUps,
  };
}
