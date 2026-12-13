import type { CaseRecord } from './case';
import { withEvent } from './case';
import { COMMUNICATION_STATES, type CommunicationStep } from './mission';

export interface CommsStatus {
  session: string;
  demo: boolean; google: boolean; phone: boolean; address?: string; simulatedAddress: string;
  cursor: number; events: CommunicationStep[];
}
export type ReviewedAction =
  | { kind: 'email'; provider: 'gmail' | 'outbox'; from: string; to: string; subject: string; text: string }
  | { kind: 'phone'; provider: 'twilio' | 'ivr'; own: string; to: string; source?: string };
export interface Review { id: string; review: ReviewedAction }

export function practiceLabel(s: Pick<CommunicationStep, 'provider' | 'selfOnly'>) {
  return s.provider === 'outbox' || s.provider === 'ivr' ? 'Simulation' : s.selfOnly ? 'Your own contact' : 'Live';
}

// On reconnect the brain can replay events. Persist each once, including intermediate
// menus that arrived while the screen was closed, without changing any reported outcome.
export function applyCommsEvents(c: CaseRecord, events: CommunicationStep[]) {
  let next = c;
  for (const e of events) {
    if (e.caseId !== c.id || !Number.isSafeInteger(e.index) || !c.revisions.some(r => r.rev === e.rev) || !COMMUNICATION_STATES.includes(e.state)) continue;
    const steps = next.communications ?? [];
    const prior = steps.find(s => s.id === e.id);
    if (prior && prior.index >= e.index) continue;
    next = withEvent({ ...next, communications: [...steps.filter(s => s.id !== e.id), e] }, 'step',
      practiceLabel(e) + ' · ' + e.bank + ' · v' + e.rev + ' · ' + e.message, new Date(e.at));
  }
  return next;
}

export function reconcileCommsSession(c: CaseRecord, session: string) {
  let next = c;
  for (const s of c.communications ?? []) {
    if (s.session === session || ['reply','disconnected','unknown','finished','stopped'].includes(s.state)) continue;
    const message = s.kind === 'email' ? 'Laptop session ended. Check Sent and your mailbox for replies.' : 'Laptop session ended. Check the call outcome.';
    const updated: CommunicationStep = { ...s, state: s.kind === 'email' ? 'disconnected' : 'stopped', message };
    next = withEvent({ ...next, communications: next.communications!.map(old => old.id === s.id ? updated : old) }, 'step',
      practiceLabel(s) + ' · ' + s.bank + ' · v' + s.rev + ' · ' + message);
  }
  return next;
}

async function post(input: object, signal?: AbortSignal) {
  const r = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin',
    body: JSON.stringify(input), cache: 'no-store', signal });
  if (!r.ok) {
    const data = await r.json().catch(() => null);
    throw new Error(data?.error ?? 'Communications unavailable. Check activity before retrying.');
  }
  return r;
}
export async function commsRequest<T>(input: object, signal?: AbortSignal): Promise<T> {
  return (await post(input, signal)).json();
}

export async function streamComms(caseId: string, cursor: number, signal: AbortSignal, receive: (s: CommsStatus) => Promise<void>) {
  const response = await post({ action: 'stream', caseId, cursor }, signal);
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Activity stream unavailable.');
  const decode = new TextDecoder();
  let remaining = '';
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    remaining += decode.decode(chunk.value, { stream: true });
    let end;
    while ((end = remaining.indexOf('\n')) >= 0) {
      await receive(JSON.parse(remaining.slice(0, end)));
      remaining = remaining.slice(end + 1);
    }
  }
}
