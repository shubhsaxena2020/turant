import { currentRevision, publish, withEvent, type CaseRecord, type CaseStep } from './case';
import { MISSION_INTENTS, type MissionCommand, type MissionReceipt, type MissionStep, type Recipient } from './mission';
import { disputed, missionSnapshot } from './missionLedger';
import { correctEvidenceReference, evidenceQuestions, reviewEvidence } from './evidence';
import { directoryEntry } from '../components/actions/builders';
import { portalGuide } from './singleDebit';

export function stepId(recipient: Recipient) {
  return recipient.channel === 'bank' && recipient.bank ? 'bank:' + recipient.bank : recipient.channel;
}

function contact(summary: CaseStep, recipient: Recipient): MissionStep {
  const id = stepId(recipient);
  const detail = summary.contacts?.find(s => s.id === id);
  if (detail) return detail;
  const legacy = !summary.contacts?.length;
  const state = legacy && summary.status === 'reference_recorded' ? 'reference_recorded'
    : legacy && (summary.status === 'done' || summary.status === 'called_pending') ? 'reported' : 'todo';
  return {
    id, recipient: { ...recipient, ...(legacy && summary.ref ? { reference: summary.ref } : {}) },
    owner: 'person', state, reason: '', ...(legacy ? { usedRev: summary.usedRev, reportedRev: summary.usedRev, recordedAt: summary.at } : {}),
  };
}

export function missionSteps(c: CaseRecord): MissionStep[] {
  const snap = missionSnapshot(c)!;
  const names = snap.transactions.filter(disputed).map(r => r.bank || '');
  const banks = [...new Map(names.map(b => [(directoryEntry(b)?.name || b).toLowerCase(), b])).values()];
  if (!banks.length) banks.push(String(snap.fields.bank?.value ?? ''));
  return c.steps.flatMap(s => {
    if (snap.transactions.length !== 1 && (s.key === 'block' || s.key === 'followup')) return [];
    if (s.key === 'block') return [contact(s, { channel: 'block', bank: banks[0] })];
    if (s.key === 'portal') return [{ ...contact(s, { channel: s.key }), kind: 'portal_autopilot' as const }];
    if (s.key !== 'bank') return [contact(s, { channel: s.key })];
    for (const old of s.contacts ?? []) {
      if (!banks.includes(old.recipient.bank ?? '')) banks.push(old.recipient.bank ?? '');
    }
    return banks.map(bank => contact(s, bank ? { channel: 'bank', bank } : { channel: 'bank' }));
  });
}

export function planNext(c: CaseRecord): { step?: MissionStep; reason: string; question?: string } {
  const snapshot = missionSnapshot(c)!;
  const steps = missionSteps(c);
  if (snapshot.singleDebit && snapshot.transactions.length === 1 && disputed(snapshot.transactions[0])) {
    const open = steps.filter(s => !['skipped', 'reported', 'reference_recorded'].includes(s.state));
    // A failed block attempt must never hold up the national helpline.
    const step = open.find(s => s.state === 'handoff_requested') ?? open.find(s => s.state !== 'busy' && s.recipient.channel !== 'followup') ?? open[0];
    if (!step) return { reason: 'All five steps have a saved outcome.' };
    const reason = step.recipient.channel === 'block' ? (step.state === 'busy' ? 'Retry the block with your bank.' : 'Block the affected card or account now, then call 1930.')
      : step.recipient.channel === 'call1930' ? 'Call 1930 and save the acknowledgement they give you.'
      : step.recipient.channel === 'portal' ? 'Report the debit on cybercrime.gov.in and save the portal acknowledgement.'
      : step.recipient.channel === 'bank' ? 'Review your bank dispute letter and record what happens when you send it.'
      : 'Follow up with the bank using your saved complaint references.';
    return { step, reason };
  }
  const question = evidenceQuestions(snapshot)[0];
  const pending = steps.find(s => s.state === 'handoff_requested');
  if (pending) return { step: pending, reason: 'What happened when you contacted ' + recipientName(pending.recipient) + '?', question };
  if (snapshot.transactions.length && snapshot.transactions.every(r => r.decision !== 'pending' && !disputed(r))) {
    return { reason: 'Keep the messages. If you shared banking details, secure the account through your bank.', question };
  }
  const open = steps.filter(s => ['todo', 'prepared', 'busy'].includes(s.state));
  const compromised = /(?:card|upi|account).{0,30}(?:compromised|stolen|blocked by someone)|(?:stolen|compromised).{0,20}(?:card|upi|account)/i.test(snapshot.narrative.join(' '));
  const next = (compromised && open.find(s => s.recipient.channel === 'bank')) || open[0];
  if (next) {
    if (next.recipient.channel === 'bank') {
      const name = directoryEntry(next.recipient.bank)?.name ?? next.recipient.bank;
      const reply = c.communications?.slice().reverse().find(s => s.kind === 'email' && s.provider === 'gmail' &&
        !s.selfOnly && s.state === 'reply' && s.bank === name && s.rev === c.currentRev);
      if (reply) return { step: next, reason: reply.bank + ' · ' + reply.message, question };
    }
    const reason = next.state === 'busy' ? 'Try contacting ' + recipientName(next.recipient) + ' again.'
      : next.recipient.channel === 'call1930' ? 'Report the loss on 1930 now.'
      : next.recipient.channel === 'bank' ? 'Contact ' + recipientName(next.recipient) + ' through its official fraud or customer care channel.'
      : 'Prepare your complaint for cybercrime.gov.in.';
    return { step: next, reason, question };
  }
  const missing = steps.find(s => s.state === 'reported' && !s.recipient.reference);
  return missing ? { step: missing, reason: 'Add the reference from ' + recipientName(missing.recipient) + ' when you receive it.', question }
    : { reason: 'Review your saved outcomes and check for a response.', question };
}

export function recipientName(r: Recipient) {
  if (r.channel === 'block') return 'Block now';
  if (r.channel === 'followup') return 'Follow-up';
  return r.channel === 'call1930' ? '1930' : r.channel === 'portal' ? 'the cybercrime portal' : r.bank || 'your bank';
}

function saveContact(c: CaseRecord, step: MissionStep, now: Date) {
  const channel = step.recipient.channel;
  const contacts = missionSteps(c).filter(s => s.recipient.channel === channel).map(s => s.id === step.id ? step : s);
  const reported = contacts.filter(s => s.reportedRev !== undefined);
  const allReported = reported.length === contacts.length;
  const status = channel === 'call1930' && step.recipient.reference ? 'reference_recorded'
    : channel === 'call1930' && reported.length ? 'called_pending'
    : allReported ? 'done' : 'todo';
  const summary: CaseStep = { key: channel, status, contacts, at: now.toISOString() };
  if (reported.length) summary.usedRev = Math.min(...reported.map(s => s.reportedRev!));
  if (contacts.length === 1 && step.recipient.reference) {
    summary.ref = step.recipient.reference;
    summary.refSource = step.recipient.referenceSource ?? 'self-reported';
  }
  return withEvent({ ...c, steps: c.steps.map(s => s.key === channel ? summary : s) }, 'step',
    recipientName(step.recipient) + ' · ' + step.reason + ' (version ' + (step.usedRev ?? c.currentRev) + ')', now);
}

const targets: Record<string, readonly string[]> = {
  next_field: ['stepId', 'expectedState'], previous_field: ['stepId', 'expectedState'],
  resume: [], review_row: ['rowId'], skip: ['stepId', 'expectedState'], prepare_packet: ['stepId', 'expectedState'],
  record_outcome: ['stepId', 'expectedState'], request_handoff: ['stepId', 'expectedState'],
};
const envelope = ['schemaVersion', 'caseId', 'baseRev', 'operationId', 'turnId', 'intent', 'args'];

/** Decline credential-bearing free text before it enters durable case history or a filing. */
export function containsCredential(text: string) {
  return text.split(/[.!?;\n।]/).some(part =>
    /(?:\b(?:otp|pin|cvv|passcode|one[- ]time (?:code|password))(?=\b|\p{N})|ओटीपी|पिन|सीवीवी)/iu.test(part)
      && /\p{N}(?:[ -]?\p{N}){2}/u.test(part)
    || /(?:password|पासवर्ड)\s*(?:was|is|था|है|[:=])\s*\S/i.test(part));
}

/** Called inside the case's read-modify-write transaction. Never performs an OS or network action. */
export function applyCommand(c: CaseRecord, op: MissionCommand, now = new Date()): { record: CaseRecord; receipt: MissionReceipt } {
  const finish = (status: MissionReceipt['status'], message: string, record = c, changedIds: string[] = []) => {
    const receipt = { operationId: op?.operationId ?? '', status, rev: record.currentRev, changedIds, message };
    return { record: status === 'applied' ? { ...record, operations: [...(record.operations ?? []), receipt] } : record, receipt };
  };
  if (!op || op.schemaVersion !== 1 || op.caseId !== c.id || !MISSION_INTENTS.includes(op.intent)
    || ![op.operationId, op.turnId].every(s => typeof s === 'string' && /^[\w-]{1,100}$/.test(s))
    || Object.keys(op).some(k => !envelope.includes(k) && !targets[op.intent].includes(k) && !(k === 'expectedSequence' && targets[op.intent].includes('expectedState')))) return finish('blocked', 'Unknown case or command.');
  const prior = c.operations?.find(r => r.operationId === op.operationId);
  if (prior) return { record: c, receipt: { ...prior, status: 'duplicate' } };
  if (op.baseRev !== c.currentRev) return finish('stale', 'The case changed. Review the current version.');
  const args = op.args ?? {};
  const allowed = op.intent === 'review_row' ? ['decision', 'reference', 'referenceLabel']
    : op.intent === 'record_outcome' ? ['outcome', 'reference', 'contactTime', 'referenceSource'] : [];
  if (typeof args !== 'object' || Array.isArray(args) || Object.keys(args).some(k => !allowed.includes(k))) return finish('blocked', 'Unknown command arguments.');
  if ([args.reference, args.contactTime].some(s => typeof s === 'string' && containsCredential(s))) return finish('blocked', 'Remove the secret code before saving.');
  if (args.reference !== undefined && (typeof args.reference !== 'string' || !/^[\p{L}\d][\p{L}\d /._-]{0,63}$/u.test(args.reference))) return finish('needs-review', 'Check the reference and its label.');
  if (op.intent === 'resume') return finish('applied', planNext(c).reason);
  if (op.intent === 'review_row') {
    const rev = currentRevision(c);
    const row = rev.ledger?.transactions.find(t => t.id === op.rowId);
    if (!row || !rev.ledger) return finish('needs-review', 'Choose a payment from this version.');
    if (!(args.decision || args.reference) || (args.decision && !['legitimate', 'excluded', 'pending', 'disputed'].includes(args.decision))
      || (!!args.reference !== !!args.referenceLabel)) {
      return finish('blocked', 'Check the payment decision or transaction reference.');
    }
    let ledger = args.reference ? correctEvidenceReference(rev.ledger, row.id, args.referenceLabel!, args.reference, now) : rev.ledger;
    if (!ledger) return finish('needs-review', 'Check the transaction reference and its label.');
    if (args.decision) {
      ledger = reviewEvidence(ledger, row.id, args.decision);
      if (ledger.transactions.find(r => r.id === row.id)?.decision !== args.decision) return finish('needs-review', 'Review this payment and its supporting records.');
    }
    const result = publish(c, c.id, rev.fields, now, { baseRev: op.baseRev, ledger });
    return finish('applied', 'Payment reviewed in version ' + result.record.currentRev + '.', result.record, [row.id]);
  }
  const step = missionSteps(c).find(s => s.id === op.stepId);
  if (!step || !op.expectedState) return finish('needs-review', 'Choose the reporting channel.');
  if (step.state !== op.expectedState || (step.sequence ?? 0) !== (op.expectedSequence ?? 0)) return finish('stale', 'This reporting step changed. Review its latest outcome.');
  const next: MissionStep = { ...step, recipient: { ...step.recipient }, recordedAt: now.toISOString(), sequence: (step.sequence ?? 0) + 1 };
  if (args.referenceSource !== undefined && (args.referenceSource !== 'portal-confirmation' || step.id !== 'portal'
    || args.outcome !== 'reported' || !/^\d{6,24}$/.test(args.reference ?? ''))) return finish('blocked', 'Check the portal acknowledgement.');
  if (op.intent === 'next_field' || op.intent === 'previous_field') {
    if (step.id !== 'portal' || !currentRevision(c).ledger?.singleDebit) return finish('blocked', 'Open the portal guide first.');
    const guide = portalGuide(missionSnapshot(c)!);
    const index = Math.max(0, Math.min((step.portalField ?? 0) + (op.intent === 'next_field' ? 1 : -1), guide.length - 1));
    const field = guide[index];
    next.portalField = index;
    next.reason = 'Reviewed ' + field.label;
    return finish('applied', field.label + '. ' + (field.value || field.hint), saveContact(c, next, now), [step.id]);
  } else if (op.intent === 'prepare_packet') {
    if (step.artifact === step.id + '@' + c.currentRev) return finish('duplicate', 'This version is already prepared.');
    if (step.state === 'todo' || step.state === 'skipped') next.state = 'prepared';
    next.artifact = step.id + '@' + c.currentRev;
    next.reason = 'Draft prepared for review';
  } else if (op.intent === 'request_handoff') {
    if (step.state === 'handoff_requested') return finish('needs-review', 'Record what happened before retrying.');
    next.state = 'handoff_requested';
    next.usedRev = c.currentRev;
    next.reason = 'Handoff requested; outcome unknown';
  } else if (op.intent === 'skip') {
    if (!['todo', 'prepared', 'busy'].includes(step.state)) return finish('blocked', 'This step already has an outcome or a pending handoff.');
    next.state = 'skipped';
    next.reason = 'Skipped by you';
  } else {
    if (!['reported', 'busy', 'not_reported'].includes(args.outcome ?? '') || (args.outcome !== 'reported' && args.reference)) return finish('needs-review', 'Choose what happened.');
    if (args.outcome === 'not_reported') {
      if (step.state !== 'handoff_requested') return finish('needs-review', 'There is no pending handoff.');
      next.state = step.reportedRev === undefined ? 'prepared' : step.recipient.reference ? 'reference_recorded' : 'reported';
      next.usedRev = step.reportedRev;
      next.reason = 'Handoff closed without a new report';
      return finish('applied', next.reason + '.', saveContact(c, next, now), [step.id]);
    }
    if (args.contactTime !== undefined && (typeof args.contactTime !== 'string' || args.contactTime.length > 64 || !args.contactTime.trim() || /[<>\r\n]/.test(args.contactTime))) return finish('needs-review', 'Check the time you contacted them.');
    next.usedRev = ['reported', 'reference_recorded', 'handoff_requested'].includes(step.state) ? step.usedRev ?? c.currentRev : c.currentRev;
    if (args.reference) {
      next.recipient.reference = args.reference;
      if (args.referenceSource || args.reference !== step.recipient.reference) next.recipient.referenceSource = args.referenceSource;
    }
    if (args.referenceSource === 'portal-confirmation') next.usedRev = op.baseRev;
    next.state = args.outcome === 'busy' ? 'busy' : next.recipient.reference ? 'reference_recorded' : 'reported';
    if (args.outcome === 'reported') next.reportedRev = next.usedRev;
    next.reason = args.referenceSource === 'portal-confirmation' ? 'Acknowledgement confirmed from the portal'
      : args.outcome === 'busy' ? 'Could not get through' : 'Contact self-reported';
    if (step.id === 'block') next.reason = args.outcome === 'busy' ? 'Could not get through to the bank' : 'Block confirmed by you';
    if (step.id === 'followup' && args.outcome === 'reported') next.reason = 'Follow-up confirmed by you';
    if (args.contactTime) next.contactTime = args.contactTime;
    if (next.state === step.state && next.reportedRev === step.reportedRev && next.recipient.reference === step.recipient.reference
      && next.recipient.referenceSource === step.recipient.referenceSource
      && next.contactTime === step.contactTime) return finish('duplicate', 'This outcome is already recorded.');
  }
  let saved = saveContact(c, next, now);
  const rev = currentRevision(c);
  if (rev.ledger && args.reference && (step.id === 'portal' || step.id === 'call1930')) {
    const ledger = { ...rev.ledger, filingReferences: { ...missionSnapshot(c)?.filingReferences, [step.id]: args.reference } };
    saved = publish(saved, c.id, rev.fields, now, { baseRev: c.currentRev, ledger, trailLeads: rev.trail?.leads }).record;
  }
  return finish('applied', next.reason + '.', saved, [step.id]);
}

export function commandFor(c: CaseRecord, intent: MissionCommand['intent'], step?: MissionStep): MissionCommand {
  const id = () => typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
  return { schemaVersion: 1, caseId: c.id, baseRev: c.currentRev, operationId: id(), turnId: id(), intent,
    ...(step ? { stepId: step.id, expectedState: step.state, expectedSequence: step.sequence ?? 0 } : {}) };
}
