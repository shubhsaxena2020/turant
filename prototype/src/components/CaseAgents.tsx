import { useEffect, useState } from 'react';
import { agentNames, agentStatus, lastCommunication, type CaseAgent } from '../lib/caseAgents';
import { useMission } from './MissionController';
import { WarmIcon } from './WarmIcon';

const icons = { trail: 'upi', portal: 'paper', email: 'otp', phone: 'phone' } as const;

export function CaseAgents() {
  const m = useMission()!;
  const c = m.record;
  const [, refresh] = useState(0);
  const started = c?.trailRun?.started;
  useEffect(() => {
    if (started === undefined) return;
    const timer = setTimeout(() => refresh(n => n + 1), Math.max(0, started + 40000 - Date.now()));
    return () => clearTimeout(timer);
  }, [started]);
  if (!c || m.sessionOnly) return null;
  return <section className="panel space-y-2 p-4" aria-label="Agents">
    <h2 className="text-title">Agents</h2>
    <ul className="grid gap-2 sm:grid-cols-2">
      {(Object.keys(agentNames) as CaseAgent[]).map(agent => {
        const comm = agent === 'email' || agent === 'phone' ? lastCommunication(c, agent) : undefined;
        const mode = agent === 'trail' ? 'Public checks' : agent === 'email' && (!comm || comm.provider === 'outbox') ? 'Local outbox'
          : agent === 'phone' && (!comm || comm.provider === 'ivr') ? 'IVR simulator'
          : agent === 'portal' && c.portalActivity?.mode !== 'live' ? 'Portal simulator' : '';
        return <li key={agent}>
          <button className="btn-line !block !px-3 !py-2 text-left" disabled={m.busy}
            aria-label={agentNames[agent]} aria-describedby={'agent-status-' + agent} onClick={() => m.openAgent(agent)}>
            <i className="agent-icon"><WarmIcon name={icons[agent]} /></i>
            <span className="block">{agentNames[agent]}</span>
            <small className="block font-normal text-muted" id={'agent-status-' + agent}>
              {m.reviewingComms === agent ? 'Needs review' : agentStatus(c, agent, m.activeAgent === agent)}{mode && ' · ' + mode}
            </small>
          </button>
        </li>;
      })}
    </ul>
  </section>;
}
