import { expect, it } from 'vitest';
import fixture from './fixtures/mission-v1.json';
import type { MissionSnapshot } from './mission';
import { portalDraft } from './portalAutopilot';
import { parseProposals } from './actionProposals';
import { publish } from './case';
import { applyCommand, commandFor, missionSteps } from './missionCommands';

it('sends only disputed debits, preserves missing identifiers and excludes credentials and evidence excerpts', () => {
  const snapshot = structuredClone(fixture.snapshot) as MissionSnapshot;
  snapshot.narrative.push('My OTP was 123456.');
  const draft = portalDraft(snapshot)!;
  expect(draft.rows.map(r => r.amount)).toEqual(['10000.00','4500.00']);
  expect(draft.rows.map(r => r.reference)).toEqual(['000000000042','']);
  expect(JSON.stringify(draft)).not.toMatch(/123456|sourceIds|excerpt|caseId/);
  snapshot.transactions.forEach(t => { t.decision = 'legitimate'; });
  expect(portalDraft(snapshot)).toBeNull();
});
it('uses a legacy recorded INR amount and excludes foreign currency', () => {
  const snapshot = { ...fixture.snapshot, transactions: [], evidence: [], narrative: [], fields: fixture.oldCase.revisions[0].fields } as MissionSnapshot;
  expect(portalDraft(snapshot)?.rows[0].amount).toBe('500.00');
  const foreign = { ...snapshot, fields: { amount: { ...snapshot.fields.amount!, currency: 'USD' } } };
  expect(portalDraft(foreign)).toBeNull();
});
it('accepts a review offer without any model-supplied login inputs', () => {
  expect(parseProposals([{ kind: 'mission', intent: 'portal_autopilot', otp: 'discard', url: 'discard' }]))
    .toEqual([{ kind: 'mission', intent: 'portal_autopilot' }]);
});

it('binds the reviewed portal receipt to its own channel and rejects an outdated version', () => {
  const s = fixture.snapshot as MissionSnapshot;
  const c = publish(null, s.caseId, s.fields, new Date(), { baseRev: null, ledger: s }).record;
  const portal = missionSteps(c).find(step => step.kind === 'portal_autopilot')!;
  const op = { ...commandFor(c, 'record_outcome', portal), args: {
    outcome: 'reported' as const, reference: '0001234567', referenceSource: 'portal-confirmation' as const,
  } };
  const saved = applyCommand(c, op);
  expect(saved.record.steps.find(step => step.key === 'portal')).toMatchObject({
    ref: '0001234567', refSource: 'portal-confirmation', usedRev: 1,
  });
  expect(applyCommand(saved.record, op).receipt.status).toBe('duplicate');
  expect(applyCommand(c, { ...op, baseRev: 0 }).receipt.status).toBe('stale');
  expect(applyCommand(c, { ...op, stepId: 'call1930' }).receipt.status).toBe('blocked');
  const manual = applyCommand(c, { ...op, args: { outcome: 'reported', reference: '0001234567' } }).record;
  const upgrade = { ...commandFor(manual, 'record_outcome', missionSteps(manual).find(s => s.id === 'portal')), args: op.args };
  expect(applyCommand(manual, upgrade).record.steps.find(s => s.key === 'portal')?.refSource).toBe('portal-confirmation');
});

