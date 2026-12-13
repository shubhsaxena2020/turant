import { currentRevision, type CaseRecord } from './case';
import type { CommunicationStep } from './mission';

export type CaseAgent = 'trail' | 'portal' | 'email' | 'phone';
export const agentNames: Record<CaseAgent, string> = {
  trail: 'Money trail', portal: 'Portal autopilot', email: 'Email my bank', phone: 'Call my bank',
};

// The link can reopen a review. It never carries its content, credentials or consent.
export function setAgentLink(agent?: CaseAgent, caseId?: string) {
  if (typeof location === 'undefined') return;
  const url = new URL(location.href);
  if (agent && caseId) {
    url.searchParams.set('mission', caseId);
    url.searchParams.set('agent', agent);
  } else {
    if (!url.searchParams.has('agent')) return;
    url.searchParams.delete('agent');
  }
  history.replaceState(null, '', url);
}

export function lastCommunication(c: CaseRecord, kind: CommunicationStep['kind']) {
  return c.communications?.filter(step => step.kind === kind).slice(-1)[0];
}

export function agentStatus(c: CaseRecord, agent: CaseAgent, reviewing: boolean, now = Date.now()) {
  const idle = reviewing ? 'Needs review' : 'Not started';
  if (agent === 'trail') {
    if (c.trailRun?.rev === c.currentRev) return now - c.trailRun.started < 40000 ? 'Running' : 'Needs you';
    if (c.trailFailedRev === c.currentRev) return 'Needs you';
    const checks = currentRevision(c).trail?.checks;
    if (checks?.mentions.some(m => m.status === 'unavailable')) return 'Needs you';
    return checks ? 'Done' : idle;
  }
  if (agent === 'portal') {
    const p = c.portalActivity;
    if (!p) return idle;
    if (p.rev !== c.currentRev) return 'Needs review';
    if (p.phase === 'complete' || (p.phase === 'preview' && p.mode === 'sim')) return 'Done';
    if (p.ended) return 'Needs review';
    return ['opening', 'filling'].includes(p.phase) ? 'Running' : 'Needs you';
  }
  const step = lastCommunication(c, agent);
  if (!step) return idle;
  if (['stopped', 'unknown', 'disconnected', 'watch_delayed'].includes(step.state)) return 'Needs you';
  if (['reply', 'watching', 'finished'].includes(step.state)) return step.rev === c.currentRev ? 'Done' : 'Needs review';
  return 'Running';
}
