import type { CaseRecord } from './case';
import { foldDigits } from './extract';
import type { MissionCommand, MissionStep, Transaction } from './mission';
import { commandFor, missionSteps, planNext, recipientName } from './missionCommands';

export const formatMoney = (minor: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(minor / 100);

export function rowLabel(row: Transaction) {
  const amount = row.amountMinor === null ? 'Amount unknown' : row.currency === 'INR' ? formatMoney(row.amountMinor) : (row.currency || 'Currency unknown') + ' ' + row.amountMinor / 100;
  return amount + (row.reference ? ', ' + row.reference.label + ' ending ' + row.reference.value.slice(-4) : ', reference missing');
}

export type LocalTurn = { message: string; command?: MissionCommand; preview?: MissionStep; confirm?: boolean; cancel?: boolean };

/** Parse only the person's words against the exact row order shown in this version. */
export function parseMissionTurn(c: CaseRecord, said: string, rows: Transaction[], selected?: MissionStep): LocalTurn | null {
  const text = foldDigits(said).trim();
  if (/^(?:yes|confirm|yes please|हाँ|हां|सही है)[.! ]*$/i.test(text)) return { message: '', confirm: true };
  if (/^(?:no|cancel|रद्द|नहीं)[.! ]*$/i.test(text)) return { message: 'Review cancelled.', cancel: true };
  if (/^(?:what(?:’|')?s left|what is left|resume|where were we|next|क्या बाकी है)[?!. ]*$/i.test(text)) return { message: planNext(c).reason };
  const steps = missionSteps(c);
  if (/\bportal autopilot\b|\bfill\b.*\bportal\b/i.test(text)) {
    return { message: 'Review the portal details and choose Start on the autopilot card.', preview: steps.find(s => s.kind === 'portal_autopilot') };
  }
  const channel = /\bbank\b|बैंक/i.test(text) ? 'bank' : /\b1930\b/.test(text) ? 'call1930' : /portal|cybercrime/i.test(text) ? 'portal' : undefined;
  const choices = channel ? steps.filter(s => s.recipient.channel === channel) : [];
  const named = choices.filter(s => s.recipient.bank && text.toLowerCase().includes(s.recipient.bank.toLowerCase()));
  const step = named.length === 1 ? named[0] : choices.length === 1 ? choices[0] : (!channel || selected?.recipient.channel === channel) ? selected : undefined;
  if (/\b(?:mine|legitimate|rent)\b|मेरा था|मेरी थी/i.test(text)) {
    if (/\b(?:not|wasn.t|isn.t|maybe|possibly)\b|नहीं/i.test(text)) return { message: 'Select the payment and check its dispute decision.' };
    const ordinal = /\b(first|second|third|fourth)\b|पहला|दूसरा|तीसरा/i.exec(text)?.[0].toLowerCase();
    const position = ordinal ? ({ first: 0, second: 1, third: 2, fourth: 3, पहला: 0, दूसरा: 1, तीसरा: 2 } as Record<string, number>)[ordinal] : undefined;
    const amount = /(?:₹|rs\.?\s*|inr\s*|\b)(\d[\d,]*(?:\.\d{1,2})?)\b/i.exec(text);
    const matches = rows.filter((r, i) => (position === undefined || i === position) && (!amount || r.amountMinor === Math.round(Number(amount[1].replace(/,/g, '')) * 100)));
    if (matches.length !== 1 || (position === undefined && !amount) || matches[0].direction !== 'debit') return { message: 'Choose the payment you want to mark as yours.' };
    const row = matches[0];
    return { message: 'Mark ' + rowLabel(row) + ' as yours and remove it from the disputed total?',
      command: { ...commandFor(c, 'review_row'), rowId: row.id, args: { decision: 'legitimate' } } };
  }
  if (/\b(?:already (?:called|reported)|(?:i|we) (?:called|reported|contacted)|line (?:was )?busy|reported already)\b|फोन किया/i.test(text)) {
    if (!step) return { message: 'Which channel did you contact? Choose 1930, your bank or the portal.' };
    const busy = /\bbusy\b/i.test(text);
    const reference = /(?:\b(?:reference|number|ref)\s*(?:is|was)?\s*[:#-]?\s*)([A-Za-z\d][A-Za-z\d/-]*)[.! ]*$/i.exec(text)?.[1];
    return { message: 'Record ' + (busy ? 'a busy line' : 'your report') + ' for ' + recipientName(step.recipient) + (reference ? ', reference ' + reference : ', without a new reference') + '?',
      command: { ...commandFor(c, 'record_outcome', step), args: { outcome: busy ? 'busy' : 'reported', ...(reference ? { reference } : {}) } } };
  }
  if (/^skip(?: this step)?[.! ]*$/i.test(text)) {
    const target = step ?? planNext(c).step;
    return target ? { message: 'Skip ' + recipientName(target.recipient) + ' for now?', command: commandFor(c, 'skip', target) } : { message: planNext(c).reason };
  }
  if (/\b(?:prepare|draft|worksheet|packet|call|dial|file it|dispute letter)\b/i.test(text)) {
    const target = step ?? (!channel ? planNext(c).step : undefined);
    return target ? { message: 'Review the ' + recipientName(target.recipient) + ' packet and choose a handoff.', preview: target } : { message: 'Choose the recipient to preview.' };
  }
  if (/^(?:done|i did it)[.! ]*$/i.test(text)) return { message: 'Choose the channel and tell me what happened.' };
  return null;
}
