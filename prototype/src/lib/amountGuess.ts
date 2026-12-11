import type { Extraction } from './extract';
import type { Report } from './report';

export const guessPrompt = 'I may have misheard. Did you mean ₹10,000?';
const askAmountAgain = 'How much money was taken?';
export const candidateAmount = 10000;

/** A direct yes to the local read-back confirms just the proposed amount. */
export function confirmedAmountReport(report: Report, affirmation: string, source: 'typed' | 'voice'): Report {
  return {
    ...report,
    fields: { ...report.fields, amount: { value: candidateAmount, confidence: 1, source } },
    conflicts: report.conflicts.filter(c => c.field !== 'amount'),
    turns: [...report.turns, affirmation],
    updatedAt: new Date().toISOString(),
  };
}

/** Only these observed, standalone recognition errors have a candidate.
 * Keep the raw transcript and keep the candidate out of the report until accepted. */
export function amountCandidate(text: string): Extraction | undefined {
  const clean = text.trim().toLowerCase().replace(/[.!।]+$/, '').trim().replace(/^(?:it was|the amount was|i said)\s+/, '');
  if (/^(?:lengthy|(?:tan|then) thousand|ten tousand)(?: rupees?)?$/.test(clean))
    return { amount: { value: candidateAmount, confidence: 1 } };
}

export function acceptsGuess(text: string): boolean {
  return /^(?:yes(?:[, ]+(?:please|that['’]s (?:right|correct)|correct))?|yeah|yep|correct|that['’]s right|haan(?: ji)?|han|sahi hai|हाँ|हां|जी हाँ|सही है)[.!। ]*$/iu.test(text.trim());
}

/** In free conversation, the previous assistant question supplies context.
 * Only the last sentence is relevant; a previous question or a read-back with
 * an amount already in it must never authorize a new guess. */
export function askedForAmount(previous: string): boolean {
  const sentences = previous.trim().split(/(?<=[.!?।])\s+/u);
  const last = sentences[sentences.length - 1];
  if (/[₹\d]/u.test(last)) return false;
  return /\bhow (?:many rupees|much (?:money|(?:did|have) you (?:pay|send|transfer|lose|spend|lost|paid|sent)|was (?:taken|lost|debited|transferred|it)))\b|\b(?:what|which) (?:was |is )?(?:the |your )?(?:amount|sum)\b|\b(?:tell me|say|share|confirm|repeat) (?:the |your )?amount\b|कितने (?:पैसे|रुपये)|कितनी राशि|\bkitn[aei] (?:paise|paisa|rup[ae]y|rak[a]?m)/iu.test(last)
    && !/\b(?:time|days|hours|minutes|long|interest)\b/iu.test(last);
}

export function amountDialogue(text: string, previous: string) {
  if (previous === guessPrompt) {
    if (acceptsGuess(text)) return { reply: 'I have recorded ₹10,000.', confirmed: true };
    if (/^(?:no|nope|wrong|nahi|nahin|नहीं|गलत)[.!। ]*$/iu.test(text.trim())) return { reply: askAmountAgain, confirmed: false };
    if (amountCandidate(text)) return { reply: guessPrompt, confirmed: false };
  } else if (askedForAmount(previous) && amountCandidate(text)) {
    return { reply: guessPrompt, confirmed: false };
  }
}

/** Keep an unconfirmed candidate out of model context and tool-generated notes. */
export function withoutAmountGuesses<T extends { role: string; content: string }>(messages: T[]): T[] {
  return messages.map((m, index) => {
    if (m.role === 'assistant' && m.content === guessPrompt) return { ...m, content: askAmountAgain };
    const reply = messages[index + 1];
    if (m.role === 'user' && reply?.role === 'assistant' && reply.content === guessPrompt && amountCandidate(m.content))
      return { ...m, content: '[Unclear speech while answering the amount question.]' };
    return m;
  });
}
