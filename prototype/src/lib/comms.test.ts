import { describe, expect, it } from 'vitest';
import { applyCommsEvents, reconcileCommsSession } from './comms';
import { missionProjection } from './missionProjection';
import { planNext } from './missionCommands';
import type { CaseRecord } from './case';
import type { CommunicationStep } from './mission';
import fixture from './fixtures/mission-v1.json';

const c = fixture.oldCase as CaseRecord;
const step: CommunicationStep = { id: 'job_1', session: 'fixture-session', index: 3, at: '2026-12-13T00:00:00.000Z', bank: 'State Bank of India',
  caseId: c.id, rev: 1, provider: 'outbox', selfOnly: true, kind: 'email', state: 'watching', message: 'Watching for replies.' };
describe('communications mission events', () => {
  it('marks a lost laptop session and retains the earlier audit without replaying an action', () => {
    const waiting = applyCommsEvents(c, [step]);
    expect(reconcileCommsSession(waiting, step.session)).toBe(waiting);
    const ended = reconcileCommsSession(waiting, 'new-session');
    expect(ended.communications?.[0].state).toBe('disconnected');
    expect(reconcileCommsSession(ended, 'new-session')).toBe(ended);
    expect(ended.steps).toEqual(c.steps);
  });
  it('preserves observed versions and timestamps across replay without marking a bank report complete', () => {
    const reply = { ...step, index: 5, state: 'reply' as const, reference: 'SIM-0042', message: 'Reply mentions complaint reference SIM-0042.' };
    const next = applyCommsEvents(c, [step, reply]);
    expect(next.communications).toEqual([reply]);
    expect(next.events.length - c.events.length).toBe(2);
    expect(next.events.slice(-1)[0]).toEqual({ at: step.at, kind: 'step', text: expect.stringContaining('Simulation') });
    expect(next.steps).toEqual(c.steps);
    expect(applyCommsEvents(next, [step, reply, { ...step, id: 'other', caseId: 'other' }])).toBe(next);
    expect(planNext(next)).toEqual(planNext(c));
    const projection = missionProjection(next);
    expect(projection.communication).toEqual({ provider: 'outbox', selfOnly: true, state: 'reply' });
    expect(JSON.stringify(projection)).not.toMatch(/SIM-0042|State Bank|job_1/);
  });
  it('only uses a reply from the selected live bank and current revision in the next step', () => {
    const record = { ...c, revisions: [{ ...c.revisions[0], fields: { ...c.revisions[0].fields, bank: { value: 'SBI', source: 'tap' as const, confidence: 1 } } }] };
    const live = { ...step, provider: 'gmail' as const, selfOnly: false, state: 'reply' as const, message: 'Check complaint reference EX-0007.' };
    expect(planNext(applyCommsEvents(record, [live])).reason).toContain('EX-0007');
    expect(planNext(applyCommsEvents(record, [{ ...live, selfOnly: true }])).reason).not.toContain('EX-0007');
  });
});
