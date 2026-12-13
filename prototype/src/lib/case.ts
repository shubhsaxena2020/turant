// A fraud case: confirmed versions of the report, the reporting steps and who acts next. Pure, no DOM.
// The rule the stage demo proves: only the current version can be used. An older draft refuses.
import type { FieldKey } from './extract';
import type { Fields } from './report';
import type { CommunicationStep, MissionLedger, MissionStep, MissionReceipt } from './mission';
import { projectedFields } from './missionLedger';
import { inspectTrail, publicInputs, type PublicChecks, type TrailLeads, type TrailStep } from './trail';
import type { PortalMode, PortalPhase } from './portalAutopilot';

export type StepKey = 'call1930' | 'bank' | 'portal' | 'block' | 'followup';
/** 1930: todo → called (reference pending) → reference recorded. Bank and portal: todo → done (self-reported). */
export type StepStatus = 'todo' | 'called_pending' | 'reference_recorded' | 'done';

export interface CaseStep {
  key: StepKey;
  status: StepStatus;
  /** A self-reported reference or a confirmation-page receipt reviewed by the person. */
  ref?: string;
  refSource?: 'self-reported' | 'portal-confirmation';
  at?: string;
  /** The version the victim used for this step, when known. */
  usedRev?: number;
  /** For a bank there can be one contact per institution. Status above summarizes these contacts. */
  contacts?: MissionStep[];
}

export interface CaseRevision {
  trail?: TrailStep;
  rev: number;
  at: string;
  /** Snapshot of the confirmed facts. Never edited after publishing. */
  fields: Fields;
  /** Fields that differ from the previous version (empty for version 1). */
  changed: FieldKey[];
  ledger?: MissionLedger;
}

export type EventKind = 'published' | 'called' | 'reference' | 'step' | 'refused';
export interface CaseEvent {
  at: string;
  kind: EventKind;
  text: string;
}

export interface CaseRecord {
  ownerId?: string;
  sample?: boolean;
  trailRun?: { id: string; rev: number; started: number; stage: string };
  trailFailedRev?: number;
  /** Same id as the report it belongs to. */
  id: string;
  currentRev: number;
  revisions: CaseRevision[];
  steps: CaseStep[];
  events: CaseEvent[];
  /** Set when a version used for a reported step was later corrected. */
  followUp?: string;
  operations?: MissionReceipt[];
  communications?: CommunicationStep[];
  portalActivity?: { rev: number; mode: PortalMode; phase: PortalPhase; at: string; ended?: true; activityId?: string };
}

export const STEP_ORDER: StepKey[] = ['call1930', 'bank', 'portal'];
const SINGLE_DEBIT_ORDER: StepKey[] = ['block', 'call1930', 'portal', 'bank', 'followup'];

export const STEP_LABEL: Record<StepKey, string> = {
  block: 'Block now',
  followup: 'Follow-up',
  call1930: 'Report on 1930',
  bank: 'Tell your bank',
  portal: 'Complaint on cybercrime.gov.in',
};

export const FIELD_LABEL: Partial<Record<FieldKey, string>> = {
  amount: 'Amount',
  time: 'Time',
  scamType: 'Type of fraud',
  bank: 'Bank',
  utr: 'Transaction reference (UTR)',
  suspectUpi: "Fraudster's UPI ID",
  suspectPhone: "Fraudster's phone",
  suspectAccount: "Fraudster's account",
};

/** The part of a field that matters for a version: value and currency, not confidence or source. */
function facts(fields: Fields): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (!v) continue;
    out[k] = `${String(v.value)}|${v.currency ?? ''}`;
  }
  return out;
}

export function changedFields(prev: Fields, next: Fields): FieldKey[] {
  const a = facts(prev);
  const b = facts(next);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => a[k] !== b[k]).sort() as FieldKey[];
}

function snapshot(fields: Fields): Fields {
  return JSON.parse(JSON.stringify(fields)) as Fields;
}

export function currentRevision(c: CaseRecord): CaseRevision {
  return c.revisions.find((r) => r.rev === c.currentRev) ?? c.revisions[c.revisions.length - 1];
}

export function revision(c: CaseRecord, rev: number): CaseRevision | undefined {
  return c.revisions.find((r) => r.rev === rev);
}

export interface PublishResult {
  record: CaseRecord;
  /** False when the facts equal the current version: confirming twice makes no new version. */
  created: boolean;
  changed: FieldKey[];
  /** True when the facts were edited from an older version than the saved one: nothing was saved. */
  conflict?: boolean;
}

/**
 * Confirm the person's facts as a new version, or return the case unchanged when nothing differs.
 * With `opts.baseRev` (the version the editor started from; null = it knew of no case), facts edited from an older
 * version than the saved one are refused, so a stale tab cannot make an old amount current again.
 */
export function publish(
  existing: CaseRecord | null | undefined,
  id: string,
  fields: Fields,
  now: Date = new Date(),
  opts?: { baseRev: number | null; ledger?: MissionLedger; trailLeads?: TrailLeads; trailChecks?: PublicChecks },
): PublishResult {
  const at = now.toISOString();
  const previousLedger = existing ? currentRevision(existing).ledger : undefined;
  const ledger = opts?.ledger ?? previousLedger;
  if (ledger) fields = projectedFields(fields, ledger);
  const ledgerFields = ledger ? { ledger: structuredClone(ledger) } : {};
  const previous = existing ? currentRevision(existing).trail : undefined;
  const leads = { ...(opts?.trailLeads ?? previous?.leads ?? {}) };
  const audit = { at, kind: 'step' as const, text: opts?.trailChecks ? 'Money trail: public lookup results saved.' : 'Money trail: checked payment evidence, routing directory, link and police directory.' };
  if (!existing) {
    const record: CaseRecord = {
      id,
      currentRev: 1,
      revisions: [{ rev: 1, at, fields: snapshot(fields), changed: [], ...ledgerFields, trail: inspectTrail(fields, leads, undefined, ledger) }],
      steps: (ledger?.singleDebit ? SINGLE_DEBIT_ORDER : STEP_ORDER).map((key) => ({ key, status: 'todo' })),
      events: [{ at, kind: 'published', text: 'Version 1 confirmed' }, audit],
    };
    return { record, created: true, changed: [] };
  }
  const cur = currentRevision(existing);
  const changed = changedFields(cur.fields, fields);
  const ledgerChanged = !!opts?.ledger && JSON.stringify(previousLedger) !== JSON.stringify(opts.ledger);
  const trailChanged = JSON.stringify(leads) !== JSON.stringify(previous?.leads ?? {})
    || (!!opts?.trailChecks && JSON.stringify(opts.trailChecks) !== JSON.stringify(previous?.checks));
  if (!changed.length && !ledgerChanged && !trailChanged) return { record: existing, created: false, changed };
  if (opts && opts.baseRev !== existing.currentRev) return { record: existing, created: false, changed, conflict: true };
  const rev = existing.currentRev + 1;
  const names = [...changed.map((k) => FIELD_LABEL[k] ?? k), ...(ledgerChanged ? ['payment details'] : []), ...(trailChanged ? ['money trail'] : [])].join(', ');
  if (!opts?.trailLeads && (ledgerChanged || changed.some(k => ['utr', 'amount', 'suspectUpi', 'suspectAccount'].includes(k)))) delete leads.receiptBank;
  const sameLookup = previous?.checks && JSON.stringify(publicInputs(cur.fields, previous.leads, previousLedger))
    === JSON.stringify(publicInputs(fields, leads, ledger));
  const trail = inspectTrail(fields, leads, opts?.trailChecks ?? (sameLookup ? previous?.checks : undefined), ledger);
  const usedOld = existing.steps.filter((s) => s.usedRev !== undefined && s.usedRev < rev && s.status !== 'todo');
  const record: CaseRecord = {
    ...existing,
    currentRev: rev,
    trailRun: undefined,
    revisions: [...existing.revisions, { rev, at, fields: snapshot(fields), changed, ...ledgerFields, trail }],
    events: [...existing.events, { at, kind: 'published', text: `Version ${rev} confirmed (changed: ${names})` }, audit],
    followUp: usedOld.length
      ? `You reported version ${Math.max(...usedOld.map((s) => s.usedRev ?? 0))}. ${usedOld.map((s) => FOLLOW_UP[s.key](names.toLowerCase())).join(' ')}`
      : existing.followUp,
  };
  return { record, created: true, changed };
}

const FOLLOW_UP: Record<StepKey, (what: string) => string> = {
  block: () => 'Check the block with your bank.',
  followup: () => 'Review your saved references.',
  call1930: (what) => `Call 1930 again and give the corrected ${what}.`,
  bank: (what) => `Tell your bank the corrected ${what}.`,
  portal: (what) => `Update your cybercrime.gov.in complaint with the corrected ${what}.`,
};

/** `current` is null when the saved case is gone (deleted on this device). */
export type UseCheck = { ok: true } | { ok: false; current: CaseRevision | null; viewed: number };

/**
 * Can a draft be used (copied, shared)? `rev` is the version the view shows, or undefined when the view knows of no
 * saved case. Only the current version can be used; a view that knows of no case can be used only if none exists.
 */
export function checkUse(c: CaseRecord | null | undefined, rev: number | undefined): UseCheck {
  if (rev === undefined) return c ? { ok: false, current: currentRevision(c), viewed: 0 } : { ok: true };
  if (!c) return { ok: false, current: null, viewed: rev };
  if (rev === c.currentRev) return { ok: true };
  return { ok: false, current: currentRevision(c), viewed: rev };
}

export function withEvent(c: CaseRecord, kind: EventKind, text: string, now: Date = new Date()): CaseRecord {
  return { ...c, events: [...c.events, { at: now.toISOString(), kind, text }] };
}

/** "I called 1930" with or without a reference. A blank reference keeps the step pending, never done. */
export function recordCall(c: CaseRecord, ref: string, now: Date = new Date()): CaseRecord {
  const clean = ref.trim().replace(/\s+/g, ' ').slice(0, 40);
  const at = now.toISOString();
  const prev = c.steps.find((s) => s.key === 'call1930');
  // A blank save never wipes a recorded reference (another tab may still show the pending form).
  if (!clean && prev?.status === 'reference_recorded') return c;
  // The same reference saved again (a retry, or a second tab) changes nothing, including the version it was used with.
  if (prev?.status === 'reference_recorded' && prev.ref === clean) return c;
  // The call was made with the version current at the time; adding its reference later keeps that version.
  const usedRev = prev?.status === 'called_pending' && prev.usedRev !== undefined ? prev.usedRev : c.currentRev;
  const steps = c.steps.map((s): CaseStep =>
    s.key !== 'call1930'
      ? s
      : clean
        ? { key: s.key, status: 'reference_recorded', ref: clean, refSource: 'self-reported', at, usedRev }
        : { key: s.key, status: 'called_pending', at, usedRev },
  );
  return withEvent(
    { ...c, steps },
    clean ? 'reference' : 'called',
    clean ? `1930 reference recorded: ${clean} (self-reported, version ${usedRev})` : `Called 1930, reference pending (version ${usedRev})`,
    now,
  );
}

/** Bank or portal reported done by the person (self-reported). Never touches the 1930 step. */
export function markStep(c: CaseRecord, key: Exclude<StepKey, 'call1930'>, done: boolean, now: Date = new Date()): CaseRecord {
  const at = now.toISOString();
  const steps = c.steps.map((s): CaseStep => (s.key !== key ? s : done ? { key, status: 'done', at, usedRev: c.currentRev } : { key, status: 'todo' }));
  return withEvent({ ...c, steps }, 'step', `${STEP_LABEL[key]}: ${done ? `done (self-reported, version ${c.currentRev})` : 'reopened'}`, now);
}

export function stepOpen(s: CaseStep): boolean {
  return s.status !== 'reference_recorded' && s.status !== 'done';
}

/** The next thing the person should do, or null when every step has a self-reported result. */
export function nextAction(c: CaseRecord): string | null {
  const s = c.steps.find(stepOpen);
  if (!s) return null;
  if (s.key === 'block' || s.key === 'followup') return STEP_LABEL[s.key];
  if (s.key === 'call1930') return s.status === 'called_pending' ? 'Add the 1930 reference number when you have it' : 'Call 1930 now';
  return s.key === 'bank' ? 'Tell your bank, using its official app, website or branch' : 'File the complaint on cybercrime.gov.in';
}

export function stepStatusText(s: CaseStep): string {
  switch (s.status) {
    case 'todo':
      return 'Not done yet';
    case 'called_pending':
      return 'Called, reference pending';
    case 'reference_recorded':
      return `Reference ${s.ref} (self-reported)`;
    case 'done':
      return 'Done (self-reported)';
  }
}
