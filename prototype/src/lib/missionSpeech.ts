import { currentRevision, type CaseRecord } from './case';
import { foldDigits } from './extract';
import type { MissionCommand, MissionStep, Transaction } from './mission';
import { commandFor, containsCredential, missionSteps, planNext, recipientName } from './missionCommands';
import { readoutDigit } from './indic/numbers';

export const formatMoney = (minor: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(minor / 100);

export function rowLabel(row: Transaction) {
  const amount = row.amountMinor === null ? 'Amount unknown' : row.currency === 'INR' ? formatMoney(row.amountMinor) : (row.currency || 'Currency unknown') + ' ' + row.amountMinor / 100;
  return amount + (row.reference ? ', ' + row.reference.label + ' ending ' + row.reference.value.slice(-4) : ', reference missing');
}

export type LocalTurn = { message: string; command?: MissionCommand; preview?: MissionStep; confirm?: boolean; cancel?: boolean };

const digitWords = ['zero','one','two','three','four','five','six','seven','eight','nine'];
function reportedReference(text: string) {
  const value = text.replace(/^(?:(?:(?:i (?:called|reported)(?: (?:1930|on the portal))?|i got|they gave me)[, .]+)?(?:my |the |mera )?(?:(?:1930|portal|complaint|acknowledg(?:e)?ment) )*(?:reference|number|acknowledg(?:e)?ment|नंबर|संख्या)(?: number)?(?: is| was| hai| है)?[ :#-]+)/i, '')
    .replace(/[.!]$/, '').trim();
  const tokens = value.toLowerCase().split(/[\s,]+/);
  const digits = tokens.map(w => digitWords.includes(w) ? String(digitWords.indexOf(w)) : w === 'oh' ? '0' : String(readoutDigit(w) ?? w));
  if (digits.every(w => /^\d+$/.test(w))) return digits.join('');
  return /^(?=[A-Za-z\d/-]*\d)[A-Za-z\d][A-Za-z\d/-]{1,63}$/.test(value) ? value : '';
}

/** Parse only the person's words against the exact row order shown in this version. */
export function parseMissionTurn(c: CaseRecord, said: string, rows: Transaction[], selected?: MissionStep): LocalTurn | null {
  const text = foldDigits(said).trim();
  if (containsCredential(text)) return { message: 'Leave out secret codes. Give only the complaint acknowledgement or payment details.' };
  if (/^(?:yes|confirm|yes please|हाँ|हां|सही है)[.! ]*$/i.test(text)) return { message: '', confirm: true };
  if (/^(?:no|cancel|रद्द|नहीं)[.! ]*$/i.test(text)) return { message: 'Review cancelled.', cancel: true };
  if (currentRevision(c).ledger?.singleDebit && rows.length === 1) {
    const steps = missionSteps(c);
    const active = selected ?? planNext(c).step;
    if (/^(?:what(?:’|')?s left|what is left|क्या बाकी है)[?!. ]*$/i.test(text)) {
      const tasks = steps.flatMap(s => {
        if (s.state === 'reported' && (s.id === 'call1930' || s.id === 'portal') && !s.recipient.reference) {
          return ['add the ' + (s.id === 'portal' ? 'portal' : '1930') + ' acknowledgement when it arrives'];
        }
        if (['skipped', 'reported', 'reference_recorded'].includes(s.state)) return [];
        if (s.state === 'handoff_requested') return ['record what happened with ' + recipientName(s.recipient)];
        return [{ block: s.state === 'busy' ? 'retry the bank block' : 'block the affected payment access', call1930: 'call 1930',
          portal: 'file on cybercrime.gov.in', bank: 'send the bank dispute letter', followup: 'follow up with the bank' }[s.recipient.channel]];
      });
      return { message: tasks.length ? 'Remaining steps: ' + tasks.join(', ') + '.' : 'All five steps have a saved outcome.' };
    }
    const target = /\bportal\b/i.test(text) ? steps.find(s => s.id === 'portal')
      : /\b1930\b/.test(text) && !/^(?:reference |number |acknowledgement )/i.test(text) ? steps.find(s => s.id === 'call1930') : active;
    if (/^(?:1930|show (?:the )?1930 script|call 1930)[.! ]*$/i.test(text)) {
      return { message: 'Read the 1930 script, then tap Dial 1930.', preview: steps.find(s => s.id === 'call1930') };
    }
    if (target?.id === 'portal' && /^(?:next|next field|अगला)[.! ]*$/i.test(text)) {
      return { message: '', command: commandFor(c, 'next_field', target) };
    }
    if (target?.id === 'portal' && /^(?:previous|previous field|पिछला)[.! ]*$/i.test(text)) {
      return { message: '', command: commandFor(c, 'previous_field', target) };
    }
    if (active && /^(?:blocked|done|i (?:blocked it|did it)|couldn['’]?t get through|could not get through|line busy|हो गया)[.! ]*$/i.test(text)) {
      const busy = /through|busy/i.test(text);
      if (/^blocked/i.test(text) && active.id !== 'block') return { message: 'Choose Block now to update the bank block.' };
      return { message: (busy ? 'Record an unsuccessful attempt for ' : 'Record completion of ') + recipientName(active.recipient) + '?',
        command: { ...commandFor(c, 'record_outcome', active), args: { outcome: busy ? 'busy' : 'reported' } } };
    }
    if (target?.id === 'portal' || target?.id === 'call1930') {
      const reference = reportedReference(text);
      if (reference && reference.length <= 64 && !/^(?:call|dial) /i.test(text)) {
        return { message: 'Save ' + recipientName(target.recipient) + ' acknowledgement ' + reference + '?',
          command: { ...commandFor(c, 'record_outcome', target), args: { outcome: 'reported', reference } } };
      }
    }
  }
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
    const unanswered = /\b(?:busy|no answer|kept ringing|(?:nobody|no one) (?:answered|picked up))\b/i.test(text)
      || /\b(?:didn['’]?t|did not|couldn['’]?t|could not) (?:answer|pick up|connect|get through)\b|नहीं उठाया|नहीं लगा/i.test(text);
    const reference = /(?:\b(?:reference|number|ref)\s*(?:is|was)?\s*[:#-]?\s*)([A-Za-z\d][A-Za-z\d/-]*)[.! ]*$/i.exec(text)?.[1];
    if (unanswered) return { message: 'Record an unsuccessful attempt for ' + recipientName(step.recipient) + '?',
      command: { ...commandFor(c, 'record_outcome', step), args: { outcome: 'busy' } } };
    return { message: 'Record your report for ' + recipientName(step.recipient) + (reference ? ', reference ' + reference : ', without a new reference') + '?',
      command: { ...commandFor(c, 'record_outcome', step), args: { outcome: 'reported', ...(reference ? { reference } : {}) } } };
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
