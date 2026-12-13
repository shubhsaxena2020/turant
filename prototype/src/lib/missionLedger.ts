import type { CaseRecord } from './case';
import { currentRevision } from './case';
import { emptyLedger, type MissionLedger, type MissionSnapshot, type Transaction } from './mission';
import type { Fields } from './report';
import { inspectTrail } from './trail';

export function disputed(row: Transaction) {
  return row.decision === 'disputed' && row.direction === 'debit' && row.status === 'posted'
    && row.currency === 'INR' && Number.isSafeInteger(row.amountMinor) && row.amountMinor! > 0;
}

export function missionTotals(rows: Transaction[]) {
  const debits = rows.filter(disputed);
  const grossMinor = debits.reduce((sum, row) => sum + row.amountMinor!, 0);
  const recoveredMinor = debits.reduce((sum, debit) => {
    const linked = rows.filter(r => r.direction === 'credit' && r.status === 'posted' && r.currency === debit.currency
      && r.decision === 'recovered' && r.linkedDebitId === debit.id && Number.isSafeInteger(r.amountMinor) && r.amountMinor! > 0);
    return sum + Math.min(debit.amountMinor!, linked.reduce((total, r) => total + r.amountMinor!, 0));
  }, 0);
  return { grossMinor, recoveredMinor, outstandingMinor: grossMinor - recoveredMinor };
}

export function projectedFields(fields: Fields, ledger: MissionLedger): Fields {
  if (!ledger.transactions.length) return { ...fields };
  const next = { ...fields };
  const rows = ledger.transactions.filter(disputed);
  const banks = new Set(rows.map(r => r.bank));
  delete next.utr;
  delete next.bank;
  delete next.time;
  if (ledger.singleDebit && rows.length === 1 && rows[0].time && fields.time) next.time = fields.time;
  if (ledger.transactions.length > 1) {
    delete next.scamType;
    delete next.paymentApp;
    if (rows.length === 1) {
      const [row] = rows;
      if (row.scamType) next.scamType = { value: row.scamType, source: 'tap', confidence: 1 };
      if (row.paymentApp) next.paymentApp = { value: row.paymentApp, source: 'tap', confidence: 1 };
    }
  }
  next.amount = { value: missionTotals(rows).grossMinor / 100, currency: 'INR', source: 'tap', confidence: 1 };
  if (banks.size === 1 && rows[0]?.bank) next.bank = { value: rows[0].bank, source: 'tap', confidence: 1 };
  const ref = rows.length === 1 ? rows[0].reference : null;
  if (ref && /^utr$/i.test(ref.label)) next.utr = { value: ref.value, source: 'tap', confidence: 1 };
  return next;
}

export function missionSnapshot(c: CaseRecord, rev = c.currentRev): MissionSnapshot | undefined {
  const r = rev === c.currentRev ? currentRevision(c) : c.revisions.find(item => item.rev === rev);
  if (!r) return undefined;
  const snapshot = { ...(r.ledger ?? emptyLedger()), schemaVersion: 1 as const, caseId: c.id, rev, fields: r.fields, trail: r.trail ?? inspectTrail(r.fields, {}, undefined, r.ledger) };
  if (rev === c.currentRev && !snapshot.filingReferences) {
    // Existing cases recorded acknowledgements in their channel summaries before letters included them.
    const references: NonNullable<MissionLedger['filingReferences']> = {};
    for (const step of c.steps) {
      if ((step.key === 'portal' || step.key === 'call1930') && step.ref && step.refSource === 'self-reported') {
        references[step.key] = step.ref;
      }
    }
    if (Object.keys(references).length) snapshot.filingReferences = references;
  }
  return snapshot;
}
