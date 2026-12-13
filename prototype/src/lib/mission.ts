import type { Fields } from './report';
import type { TrailStep } from './trail';
import type { StepKey } from './case';
import type { ScamType } from './extract';

export const MISSION_SCHEMA = 1 as const;
export type EvidenceKind = 'text' | 'csv' | 'manual' | 'image' | 'sms';
export interface Evidence {
  id: string;
  kind: EvidenceKind;
  label: string;
  location: string;
  capturedAt: string;
  excerpt: string;
  payeeUpi?: string;
  beneficiaryBank?: string;
}
export interface FieldOrigin {
  field: string;
  sourceId: string;
  location: string;
  status: 'observed' | 'user-confirmed' | 'contested';
}
export interface Transaction {
  id: string;
  sourceIds: string[];
  origins: FieldOrigin[];
  amountMinor: number | null;
  currency: string | null;
  bank: string | null;
  rail: string | null;
  paymentApp?: string;
  scamType?: ScamType;
  direction: 'debit' | 'credit' | 'unknown';
  status: 'posted' | 'pending' | 'failed' | 'unknown';
  time: { text: string; precision: 'date' | 'minute' | 'second' | 'unknown' } | null;
  reference: { label: string; value: string } | null;
  decision: 'pending' | 'disputed' | 'legitimate' | 'excluded' | 'recovered';
  /** Explicitly confirmed link from a recovered credit to its disputed debit. */
  linkedDebitId?: string;
}
export interface MissionLedger {
  /** Created from one self-reported debit. Imported multi-payment cases keep their existing plan. */
  singleDebit?: true;
  filingReferences?: Partial<Record<'call1930' | 'portal', string>>;
  evidence: Evidence[];
  transactions: Transaction[];
  narrative: string[];
  issues: string[];
  /** The person's stated bank alert time, separate from when evidence was imported. */
  alertReceivedAt?: string;
}
export interface MissionSnapshot extends MissionLedger {
  trail?: TrailStep;
  schemaVersion: 1;
  caseId: string;
  rev: number;
  fields: Fields;
}
export type Recipient = { channel: StepKey; bank?: string; reference?: string; referenceSource?: 'portal-confirmation' };
export const COMMUNICATION_STATES = ['sending','watching','reply','watch_delayed','unknown','disconnected','dialing','listening','menu','holding','human','bridging','bridged','finished','stopped'] as const;
export interface CommunicationStep {
  id: string;
  session: string;
  index: number;
  caseId: string;
  rev: number;
  bank: string;
  kind: 'email' | 'phone';
  provider: 'outbox' | 'gmail' | 'ivr' | 'twilio';
  selfOnly: boolean;
  state: typeof COMMUNICATION_STATES[number];
  at: string;
  message: string;
  reference?: string;
}
export type MissionStepState = 'todo' | 'prepared' | 'handoff_requested' | 'busy' | 'reported' | 'reference_recorded' | 'skipped';
export interface MissionStep {
  portalField?: number;
  kind?: 'portal_autopilot';
  id: string;
  recipient: Recipient;
  owner: 'person' | 'agent';
  state: MissionStepState;
  reason: string;
  usedRev?: number;
  artifact?: string;
  recordedAt?: string;
  contactTime?: string;
  /** Last version the person says actually reached this recipient, retained across retries. */
  reportedRev?: number;
  sequence?: number;
}
export const MISSION_INTENTS = ['review_row', 'prepare_packet', 'record_outcome', 'resume', 'skip', 'request_handoff', 'next_field', 'previous_field'] as const;
export type MissionIntent = typeof MISSION_INTENTS[number];
export interface MissionCommand {
  schemaVersion: 1;
  caseId: string;
  baseRev: number;
  operationId: string;
  turnId: string;
  intent: MissionIntent;
  rowId?: string;
  stepId?: string;
  expectedState?: MissionStepState;
  expectedSequence?: number;
  args?: { decision?: Transaction['decision']; reference?: string; referenceLabel?: string; outcome?: 'busy' | 'reported' | 'not_reported'; contactTime?: string; referenceSource?: 'portal-confirmation' };
}
export interface MissionReceipt {
  operationId: string;
  status: 'applied' | 'duplicate' | 'stale' | 'needs-review' | 'blocked';
  rev: number;
  changedIds: string[];
  message: string;
}
/** EvidenceReview edits an unsaved draft. The host publishes only after explicit confirmation. */
export interface EvidenceReviewProps {
  ledger: MissionLedger;
  onChange: (ledger: MissionLedger) => void;
}
/** The host verifies the revision while holding the case lock before executing a visible tap. */
export interface FilingPacketProps {
  snapshot: MissionSnapshot;
  recipient: Recipient;
  language: 'en' | 'hi';
  prior?: MissionSnapshot;
  onCopy: (rev: number, text: string) => Promise<boolean>;
  onHandoff: (rev: number, go: () => void) => Promise<boolean>;
}
export function emptyLedger(): MissionLedger {
  return { evidence: [], transactions: [], narrative: [], issues: [] };
}
