// A fraud case: confirmed versions of the report, the reporting steps and who acts next. Pure, no DOM.
// The rule the stage demo proves: only the current version can be used. An older draft refuses.
import type { FieldKey } from './extract';
import type { Fields } from './report';

export type StepKey = 'call1930' | 'bank' | 'portal';
/** 1930: todo → called (reference pending) → reference recorded. Bank and portal: todo → done (self-reported). */
export type StepStatus = 'todo' | 'called_pending' | 'reference_recorded' | 'done';

export interface CaseStep {
  key: StepKey;
  status: StepStatus;
  /** A reference the victim tells us. Turant never checks it with anyone. */
  ref?: string;
  refSource?: 'self-reported';
  at?: string;
  /** The version the victim used for this step, when known. */
  usedRev?: number;
}

export interface CaseRevision {
  rev: number;
  at: string;
  /** Snapshot of the confirmed facts. Never edited after publishing. */
  fields: Fields;
  /** Fields that differ from the previous version (empty for version 1). */
  changed: FieldKey[];
}

export type EventKind = 'published' | 'called' | 'reference' | 'step' | 'refused';
export interface CaseEvent {
  at: string;
  kind: EventKind;
  text: string;
}

export interface CaseRecord {
  /** Same id as the report it belongs to. */
  id: string;
  currentRev: number;
  revisions: CaseRevision[];
  steps: CaseStep[];
  events: CaseEvent[];
  /** Set when a version used for a reported step was later corrected. */
  followUp?: string;
}

export const STEP_ORDER: StepKey[] = ['call1930', 'bank', 'portal'];

export const STEP_LABEL: Record<StepKey, string> = {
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
}

/** Confirm the person's facts as a new version, or return the case unchanged when nothing differs. */
export function publish(existing: CaseRecord | null | undefined, id: string, fields: Fields, now: Date = new Date()): PublishResult {
  const at = now.toISOString();
  if (!existing) {
    const record: CaseRecord = {
      id,
      currentRev: 1,
      revisions: [{ rev: 1, at, fields: snapshot(fields), changed: [] }],
      steps: STEP_ORDER.map((key) => ({ key, status: 'todo' })),
      events: [{ at, kind: 'published', text: 'Version 1 confirmed' }],
    };
    return { record, created: true, changed: [] };
  }
  const cur = currentRevision(existing);
  const changed = changedFields(cur.fields, fields);
  if (!changed.length) return { record: existing, created: false, changed };
  const rev = existing.currentRev + 1;
  const names = changed.map((k) => FIELD_LABEL[k] ?? k).join(', ');
  const usedOld = existing.steps.filter((s) => s.usedRev !== undefined && s.usedRev < rev && s.status !== 'todo');
  const record: CaseRecord = {
    ...existing,
    currentRev: rev,
    revisions: [...existing.revisions, { rev, at, fields: snapshot(fields), changed }],
    events: [...existing.events, { at, kind: 'published', text: `Version ${rev} confirmed (changed: ${names})` }],
    followUp: usedOld.length
      ? `You reported version ${Math.max(...usedOld.map((s) => s.usedRev ?? 0))}. Tell ${usedOld.map((s) => STEP_LABEL[s.key]).join(' and ')} about the corrected ${names.toLowerCase()}.`
      : existing.followUp,
  };
  return { record, created: true, changed };
}

export type UseCheck = { ok: true } | { ok: false; current: CaseRevision; viewed: number };

/** Can a draft of version `rev` be used (copied, shared)? Only the current version can. */
export function checkUse(c: CaseRecord | null | undefined, rev: number): UseCheck {
  if (!c) return { ok: true };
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
  const steps = c.steps.map((s): CaseStep =>
    s.key !== 'call1930'
      ? s
      : clean
        ? { key: s.key, status: 'reference_recorded', ref: clean, refSource: 'self-reported', at, usedRev: c.currentRev }
        : { key: s.key, status: 'called_pending', at, usedRev: c.currentRev },
  );
  return withEvent(
    { ...c, steps },
    clean ? 'reference' : 'called',
    clean ? `1930 reference recorded: ${clean} (self-reported, version ${c.currentRev})` : `Called 1930, reference pending (version ${c.currentRev})`,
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
  const s = STEP_ORDER.map((k) => c.steps.find((x) => x.key === k)).find((x) => x && stepOpen(x));
  if (!s) return null;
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
