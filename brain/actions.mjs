const kinds = ['fill_report', 'call_1930', 'portal_complaint', 'bank_dispute', 'block_steps', 'reminder', 'share_family', 'save_case'];

export const actionTool = {
  type: 'function',
  function: {
    name: 'propose_action',
    description: 'Offer a review card when the user wants one of these actions. A card alone does nothing. Offer all actions explicitly requested. The person chooses whether to use each card. For fill_report, quote their own statements about this incident, including any corrections.',
    parameters: {
      type: 'object', additionalProperties: false, required: ['kind'],
      properties: {
        kind: { type: 'string', enum: kinds },
        quotes: { type: 'array', items: { type: 'string' }, description: 'For fill_report only: exact phrases from the user, in their original language.' },
        bank: { type: 'string', description: 'For block_steps or fill_report: include the exact bank name stated by the user, especially for an unlisted bank.' },
      },
    },
  },
};

/** Tool arguments are untrusted. The client supplies every destination and builds drafts locally. */
export function proposal(args, messages) {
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
