import { describe, expect, it } from 'vitest';
import { agentStatus } from './caseAgents';
import { publish, type CaseRecord } from './case';
import type { CommunicationStep } from './mission';

const saved = () => publish(null, 'fixture', {}, new Date(), { baseRev: null }).record;
const portal = (phase: NonNullable<CaseRecord['portalActivity']>['phase'], mode: 'sim' | 'live' = 'sim') =>
  ({ ...saved(), portalActivity: { phase, mode, rev: 1, at: new Date().toISOString() } });

describe('agent statuses', () => {
  it('distinguishes a review, an active lookup, a lost connection and saved results', () => {
    const c = saved();
    expect(agentStatus(c, 'trail', false)).toBe('Not started');
    expect(agentStatus(c, 'trail', true)).toBe('Needs review');
    c.trailRun = { rev: 1, id: 'run', started: 1000, stage: 'Checking' };
    expect(agentStatus(c, 'trail', true, 2000)).toBe('Running');
    expect(agentStatus(c, 'trail', false, 42000)).toBe('Needs you');
    delete c.trailRun;
    c.trailFailedRev = 1;
    expect(agentStatus(c, 'trail', false)).toBe('Needs you');
    delete c.trailFailedRev;
    c.revisions[0].trail!.checks = { checked: '2026-12-13', mentions: [] };
    expect(agentStatus(c, 'trail', false)).toBe('Done');
  });
  it('marks practice complete at preview and leaves a live preview with the person', () => {
    expect(agentStatus(portal('opening'), 'portal', true)).toBe('Running');
    for (const phase of ['phone', 'otp', 'captcha', 'stuck'] as const)
      expect(agentStatus(portal(phase), 'portal', true)).toBe('Needs you');
    expect(agentStatus(portal('preview'), 'portal', false)).toBe('Done');
    expect(agentStatus(portal('preview', 'live'), 'portal', false)).toBe('Needs you');
    const c = portal('phone');
    Object.assign(c.portalActivity, { ended: true });
    expect(agentStatus(c, 'portal', false)).toBe('Needs review');
  });
  it('tracks the two communication channels independently across case revisions', () => {
    const c = saved();
    const base = { session: 'fixture', caseId: c.id, rev: 1, bank: 'SBI', at: '', selfOnly: false, message: '' };
    const mail: CommunicationStep = { ...base, id: 'e', index: 1, kind: 'email', provider: 'outbox', state: 'watching' };
    const call: CommunicationStep = { ...base, id: 'p', index: 2, kind: 'phone', provider: 'ivr', state: 'holding' };
    c.communications = [mail, call];
    expect(agentStatus(c, 'email', false)).toBe('Done');
    expect(agentStatus(c, 'phone', false)).toBe('Running');
    call.state = 'stopped';
    expect(agentStatus(c, 'phone', false)).toBe('Needs you');
    c.currentRev = 2;
    expect(agentStatus(c, 'email', false)).toBe('Needs review');
  });
});
