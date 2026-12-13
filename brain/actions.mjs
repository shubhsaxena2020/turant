import handles from '../prototype/shared/trail-handles.json' with { type: 'json' };

const kinds = ['fill_report', 'call_1930', 'portal_complaint', 'bank_dispute', 'block_steps', 'reminder', 'share_family', 'save_case'];
const missionIntents = ['review_row', 'prepare_packet', 'record_outcome', 'resume', 'communications', 'portal_autopilot', 'money_trail'];
const states = ['todo', 'prepared', 'handoff_requested', 'busy', 'reported', 'reference_recorded', 'skipped'];

// Only counts, ordinal labels and enumerated states are needed to offer a local review.
export function missionContext(value) {
  if (!value || !Number.isSafeInteger(value.rev) || value.rev < 1 || !Number.isInteger(value.rowCount) || value.rowCount < 0) return undefined;
  const steps = Array.isArray(value.steps) ? value.steps.slice(0, 12).flatMap(s =>
    ['call1930', 'bank', 'portal', 'block', 'followup'].includes(s?.channel) && states.includes(s?.state) ? [{ channel: s.channel, state: s.state }] : []) : [];
  const p = value.portal;
  const portal = ['live','sim'].includes(p?.mode) && ['opening','terms','phone','otp','captcha','filling','preview','stuck','complete'].includes(p?.phase)
    ? { mode: p.mode, phase: p.phase } : null;
  const activity = value.communication;
  const communication = activity && ['outbox','ivr','gmail','twilio'].includes(activity.provider) &&
    ['sending','watching','reply','watch_delayed','unknown','disconnected','dialing','listening','menu','holding','human','bridging','bridged','finished','stopped'].includes(activity.state)
    ? { provider: activity.provider, state: activity.state, selfOnly: activity.selfOnly === true } : undefined;
  return { rev: value.rev, rowCount: Math.min(value.rowCount, 10000), steps, ...(portal && { portal }), ...(communication && { communication }),
    ...(typeof value.trailHandle === 'string' && Object.hasOwn(handles, value.trailHandle) && { trailHandle: value.trailHandle }) };
}

export const actionTool = {
  type: 'function',
  function: {
    name: 'propose_action',
    description: 'Offer a review card when the user wants one of these actions. A card alone does nothing. Offer all actions explicitly requested. The person chooses whether to use each card. For fill_report, quote their own statements about this incident, including any corrections.',
    parameters: {
      type: 'object', additionalProperties: false, required: ['kind'],
      properties: {
        kind: { type: 'string', enum: [...kinds, 'mission'] },
        intent: { type: 'string', enum: missionIntents, description: 'For a current mission only. Use communications to review sending a dispute letter, calling a bank, or checking replies. Speak only the supplied communication state. Label outbox and ivr as simulated and selfOnly as the person’s own contact. The person confirms in the browser. Use portal_autopilot to offer filling the financial fraud portal. The person starts it from the card and enters login details privately there. No login details in chat or voice.' },
        quotes: { type: 'array', items: { type: 'string' }, description: 'For fill_report only: exact phrases from the user, in their original language.' },
        bank: { type: 'string', description: 'For block_steps or fill_report: include the exact bank name stated by the user, especially for an unlisted bank.' },
      },
    },
  },
};

/** Tool arguments are untrusted. The client supplies every destination and builds drafts locally. */
export function proposal(args, messages, mission) {
  if (args?.kind === 'mission') return mission && missionIntents.includes(args.intent) ? { kind: 'mission', intent: args.intent } : null;
  if (!kinds.includes(args?.kind)) return null;
  const words = messages.filter(m => m.role === 'user').map(m => m.content);
  const quoted = q => typeof q === 'string' && q.trim() && words.some(s => s.includes(q));
  const bank = quoted(args.bank) && args.bank.length <= 80 ? args.bank : undefined;
  if (args.kind === 'fill_report') {
    const quotes = Array.isArray(args.quotes) ? args.quotes.filter(quoted).slice(-12) : [];
    return { kind: args.kind, quotes: quotes.length ? quotes : words.slice(-1), ...(bank ? { bank } : {}) };
  }
  if (args.kind === 'block_steps' && bank) return { kind: args.kind, bank };
  return { kind: args.kind };
}

export function reviewActions(actions, messages, notes, prepare) {
  const offers = new Map(actions.filter(Boolean).map(a => [a.kind, a]));
  const fills = actions.filter(a => a?.kind === 'fill_report');
  if (fills.length > 1) offers.set('fill_report', {
    ...Object.assign({}, ...fills),
    quotes: [...new Set(fills.flatMap(a => a.quotes))].slice(-12),
  });
  if (notes.length && !offers.has('fill_report')) offers.set('fill_report', proposal({ kind: 'fill_report' }, messages));
  if (prepare) offers.set('portal_complaint', { kind: 'portal_complaint' });
  return offers.size ? { proposals: [...offers.values()] } : {};
}
