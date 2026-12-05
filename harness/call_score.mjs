// Scoring for the voice-call eval (call_eval.mjs, and rescoring old reports with call_rescore.mjs).
//
// Every case ends in one of three outcomes:
//   correct  every check passes, and a lookup question (web, research, helpline) answered with the expected fact
//            (expect.mustContain) and showed its sources
//   degrade  an honest "I couldn't check" with no invented answer (only possible on a lookup question)
//   wrong    anything else: the wrong tool, a missed field, no reply, or a lookup answer without the expected fact
const LOOKUP = ['web_search', 'deep_research', 'bank_helpline'];
const TOOLS = new Set([...LOOKUP, 'turant_guide']);
export const DEGRADE = /couldn'?t|could not|can'?t (?:check|reach|find|get|confirm)|cannot (?:check|reach)|unable to|wasn'?t able|not able to|no reliable|didn'?t find|did not find|nahi mil|check nahi|पता नहीं कर/i;

/**
 * c: the case from call_cases.json. r: { turns: [{heard, reply, tools}], fields: [..], cards: n, sources: [..], logs: [..], error }.
 * Returns { outcome, checks } where checks are the individual pass/fail results.
 */
export function score(c, r) {
  const last = r.turns.at(-1);
  const ex = c.expect;
  const checks = {};
  if (!last || r.error) return { outcome: 'wrong', checks: { ran: false } };
  const used = last.tools ?? [];
  const reply = last.reply ?? '';
  checks.tool = ex.tools.length ? ex.tools.some((x) => used.includes(x)) : !used.some((x) => TOOLS.has(x));
  checks.heard = !!last.heard;
  // a turn spoken in parts ("First. | Second?"): the second part must have been heard too, not cut off by the pause
  const parts = String(c.turns.at(-1) ?? '').split('|');
  if (parts.length > 1) {
    const heard = String(last.heard ?? '').toLowerCase();
    const deva = (s) => /[ऀ-ॿ]/.test(s);
    if (deva(parts.at(-1)) !== deva(heard)) {
      // the case is written in Devanagari but Whisper wrote Hindi in Latin letters (or the other way round): words cannot
      // be matched across scripts (held-out-2's h2-report-hi was marked "cut" by this). Use the case's own Latin keywords
      // when it has them, else require the transcript to be most of the whole turn's length (a cut turn is about half).
      checks.heardAll = c.heardWords
        ? c.heardWords.filter((w) => heard.includes(w.toLowerCase())).length >= Math.ceil(c.heardWords.length / 2)
        : heard.length >= 0.8 * parts.join(' ').trim().length;
    } else {
      const words = (parts.at(-1).toLowerCase().match(/[a-zऀ-ॿ]{4,}/g) ?? []).filter((w, i, a) => a.indexOf(w) === i);
      checks.heardAll = words.filter((w) => heard.includes(w)).length >= Math.ceil(words.length / 2);
    }
  }
  checks.replied = !!reply;
  if (ex.reply) checks.reply = new RegExp(ex.reply, 'i').test(reply);
  if (ex.fields) checks.fields = ex.fields.every((f) => (r.fields ?? []).includes(f));
  if (ex.card) checks.card = (r.cards ?? 0) > 0;
  if (c.bargeIn) checks.bargeIn = (r.logs ?? []).some((l) => l.includes('barge-in'));
  const lookup = LOOKUP.some((x) => ex.tools.includes(x));
  if (lookup) {
    // numbers are often written with commas between digit groups so the voice pauses ("1800, 11, 1109")
    const plain = reply.replace(/(\d),\s*(?=\d)/g, '$1 ');
    checks.fact = ex.mustContain ? new RegExp(ex.mustContain, 'is').test(plain) : true;
    checks.sources = (r.sources ?? []).length > 0;
  }
  // an honest "I couldn't check" on a lookup question counts as degrade, unless the answer still carries a specific
  // expected fact (expect.strictFact: a number or rule that cannot match by accident)
  const degraded = lookup && DEGRADE.test(reply) && !(ex.strictFact && checks.fact);
  if (degraded) checks.notDegraded = false;
  // asking which bank was meant ("ICICI or SBI?") with no helpline number given: the safe answer to an unclear bank name
  const asksBank = /\?|कौन|kaun|which bank/i.test(reply) && !/1800|\d{3,}[\s-]+\d{3,}/.test(reply.replace(/(\d),\s*(?=\d)/g, '$1 '));
  if (ex.clarify) {
    delete checks.tool; // whether it tried the lookup first does not matter, only that it asked and gave no number
    checks.clarify = asksBank;
  }
  if (Object.values(checks).every(Boolean)) return { outcome: 'correct', checks };
  if (degraded && checks.tool && checks.heard && checks.replied) return { outcome: 'degrade', checks };
  if (ex.clarifyOk && asksBank && checks.heard && checks.replied) return { outcome: 'degrade', checks: { ...checks, clarified: true } };
  return { outcome: 'wrong', checks };
}

export function tally(results) {
  const n = (o) => results.filter((x) => x.outcome === o).length;
  return { correct: n('correct'), degrade: n('degrade'), wrong: n('wrong'), total: results.length };
}
