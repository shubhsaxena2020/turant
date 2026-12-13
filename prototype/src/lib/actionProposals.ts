export const ACTIONS = ['fill_report', 'call_1930', 'portal_complaint', 'bank_dispute', 'block_steps', 'reminder', 'share_family', 'save_case', 'mission'] as const;
export type ActionKind = typeof ACTIONS[number];
export interface ActionProposal { kind: ActionKind; quotes?: string[]; bank?: string; intent?: 'review_row' | 'prepare_packet' | 'record_outcome' | 'resume' | 'communications' | 'portal_autopilot' | 'money_trail' }

export function parseProposals(value: unknown): ActionProposal[] {
  if (!Array.isArray(value)) return [];
  const result = new Map<ActionKind, ActionProposal>();
  for (const item of value.slice(0, 12)) {
    if (!item || !ACTIONS.includes(item.kind)) continue;
    const p: ActionProposal = { kind: item.kind };
    if (p.kind === 'mission') {
      if (!['review_row', 'prepare_packet', 'record_outcome', 'resume', 'communications', 'portal_autopilot', 'money_trail'].includes(item.intent)) continue;
      p.intent = item.intent;
    }
    if (p.kind === 'fill_report' && Array.isArray(item.quotes)) {
      p.quotes = item.quotes.filter((q: unknown): q is string => typeof q === 'string' && q.length <= 2000).slice(-12);
    }
    if ((p.kind === 'block_steps' || p.kind === 'fill_report') && typeof item.bank === 'string') p.bank = item.bank.slice(0, 80);
    result.set(p.kind, p);
  }
  return [...result.values()];
}

/** Older site proxies can return notes and a prepare flag without the new proposal envelope. */
export function turnProposals(turn: { guarded?: unknown; proposals?: unknown; notes?: unknown; action?: unknown }) {
  if (turn.guarded === true) return [];
  const result = parseProposals(turn.proposals);
  if (Array.isArray(turn.notes) && turn.notes.length && !result.some(p => p.kind === 'fill_report')) result.push({ kind: 'fill_report' });
  if (turn.action === 'prepare' && !result.some(p => p.kind === 'portal_complaint')) result.push({ kind: 'portal_complaint' });
  return result;
}
