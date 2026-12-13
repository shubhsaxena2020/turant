import { detectIntent, extractFields, FIELD_ORDER, parseCorrection, selfCorrection, withoutHelplineCall, type Extraction } from './extract';
import { findTime } from './indic/time';
import { toLocalInput } from './format';
import type { Fields, Report, Source } from './report';
import { asksSomething } from './useListen';

export const OFFLINE = "I can't answer that right now, but I can still write your complaint.";
export function requestKind(text: string) {
  const s = text.trim();
  if (/^(?:(?:can|could|would) you |please |zara )*(?:speak (?:more )?slowly|slow down|slower|dheere bol|धीरे बोल)/iu.test(s)) return 'slow';
  if (/^(?:(?:can|could|would) you |please |zara )*(?:repeat|say (?:that|it) again|dobara bol|phir se bol|दोबारा|फिर से बोल)/iu.test(s)) return 'repeat';
  if (/^(?:no[, ]+(?:it was|actually|the )|actually[, ]|correction\b|nahi[, ]|nahin[, ]|नहीं[, ])/iu.test(s)) return 'correction';
  if (asksSomething(s) || /(?:क्या|क्‍या|kya|kaise)\s+(?:hai|tha|है|था)|^(?:let.s (?:switch|talk)|change (?:the )?topic|baat badal|विषय बदल)/iu.test(s)) return 'question';
  if (detectIntent(s) === 'skip' || /(?:rather (?:not|skip)|don.t want to (?:share|say|answer)|won.t (?:share|say)|nahi bata|नहीं बता)/iu.test(s)) return 'skip';
  return 'statement';
}

/** Keep a stated loss before a question; never treat the question's examples as report facts. */
export function spokenFacts(text: string, lang: string, now = new Date(), minConfidence = 0.7): { ext: Extraction; corrected: boolean } {
  const kind = requestKind(text);
  if (kind === 'correction') {
    const c = parseCorrection(text, { now, lang });
    if (c) return { ext: { [c.field]: { value: c.value, confidence: c.confidence } }, corrected: true };
  }
  const statements: string[] = [];
  for (const sentence of text.split(/(?<=[.!?।])\s+/u)) {
    const kind = requestKind(sentence);
    if (kind === 'statement' || (kind === 'correction' && statements.length && !asksSomething(sentence))) statements.push(sentence);
  }
  const hits = statements.length ? extractFields(statements.join(' '), { now, lang }) : {};
  return { ext: Object.fromEntries(Object.entries(hits).filter(([,v]) => v.confidence >= minConfidence)), corrected: false };
}

/** Extract report fields from a transcript or a quoted part of it, preserving day-only dates. */
export function transcriptFields(text: string, lang: string, source: Source, now: Date, minConfidence = 0.7): Fields {
  const phrase = text.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
  const { ext } = spokenFacts(phrase, lang, now, minConfidence);
  const kind = requestKind(phrase);
  if (kind === 'statement' || kind === 'correction') {
    const day = findTime(withoutHelplineCall(phrase), now);
    if (day && (day.kind === 'day' || (day.kind === 'date' && day.tolerance === 720))) {
      ext.time = { value: toLocalInput(day.date.toISOString()).slice(0, 10), confidence: 0.85 };
    }
  }
  const fields: Fields = {};
  for (const key of FIELD_ORDER) {
    const hit = ext[key];
    if (hit) fields[key] = { ...hit, source };
  }
  return fields;
}

/** Isolate the clauses that state amounts. A correction belongs to the preceding clause. */
export function paymentStatements(text: string, lang: string, source: Source, now: Date) {
  const statements: { text: string; fields: Fields }[] = [];
  const normal = text.replace(/\bRs\.\s*/gi, 'Rs ').replace(/\b(actually|sorry|i mean|correction),\s*/gi, '$1 ');
  const clauses = normal.split(/(?<=[.!?।])\s+|[;\n]+|,\s+(?=₹|inr\b|rs\b|\d[\d,.]*\s+(?:rupees|from\b))|(?:,\s*|\s+)(?:and then|then|and separately|separately|plus|and|और|फिर|aur)\s+(?=₹|rs\b|inr\b|\d|another\b|there\b|i\b|my\b|मेरे|मैंने|[\p{L} ]{1,25}\b(?:debited|deducted|took|charged)\b)/iu);
  for (const clause of clauses) {
    if (!clause.trim()) continue;
    const last = statements[statements.length - 1];
    if (last && /^(?:actually|no sorry|sorry|i mean|correction|सॉरी)[ ,]/i.test(clause.trim())) {
      const corrected = transcriptFields(last.text + '. ' + clause, lang, source, now, 0.5);
      if (corrected.amount) { last.text += '. ' + clause; last.fields = corrected; }
      continue;
    }
    const fields = transcriptFields(clause, lang, source, now, 0.5);
    // “I lost 1250 from Axis, 3900 from SBI” omits the loss verb in the second clause.
    if (last && !fields.amount && fields.bank) {
      const omittedVerb = /^(\d[\d,]*(?:\.\d{1,2})?)\s+from\b/i.exec(clause.trim());
      const amount = omittedVerb && extractFields(omittedVerb[1], { hint: 'amount', lang, now }).amount;
      if (amount) fields.amount = { ...amount, source, currency: last.fields.amount?.currency };
    }
    if (last && !fields.amount && fields.paymentApp && /^i (?:used|paid (?:via|through|using))\s+/i.test(clause.trim())) {
      last.fields.paymentApp = fields.paymentApp;
    }
    if (fields.amount) statements.push({ text: clause, fields });
  }
  return statements;
}

/** Two labelled amounts in an undivided clause cannot safely share one set of fields. */
export function ambiguousAmounts(clause: string) {
  const amounts = clause.match(/(?:₹|\b(?:inr|rs\.?))\s*\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s*(?:rupees?|rupay[ae]|रुपये?|रुपए)/gi);
  return !!amounts && amounts.length > 1 && !selfCorrection(clause);
}

/** A bank or an amount qualified as belonging to another payment cannot fill the first one. */
export function mentionsOtherPayments(text: string) {
  return /\b(?:twice|(?:two|both|multiple|several)\s+(?:payments|transfers|debits|transactions)|(?:another|second|other)\s+(?:payment|transfer|debit|transaction|one))\b|(?:दूसर[ाीे]|दो)\s*(?:पेमेंट|भुगतान|लेनदेन)/iu.test(text);
}

export function applyHeard(report: Report, text: string, lang: string, source: Source, before = report.fields): Report {
  const now = new Date();
  const parts = paymentStatements(text, lang, source, now);
  if (mentionsOtherPayments(text) || parts.length > 1 || parts.some(p => ambiguousAmounts(p.text))) return report;
  const extracted = transcriptFields(text, lang, source, now, 0.5);
  if (before.amount !== report.fields.amount) return report;
  if (report.fields.amount && extracted.amount && differentPayment(report.fields, extracted)
    && requestKind(text) !== 'correction') return report;
  const keys = FIELD_ORDER.filter(k => (extracted[k]?.confidence ?? 0) >= 0.5 && before[k] === report.fields[k]);
  if (!keys.length) return report;
  const fields = { ...report.fields };
  for (const k of keys) fields[k] = extracted[k];
  return { ...report, fields, conflicts: report.conflicts.filter(c => !keys.includes(c.field)), updatedAt: now.toISOString() };
}

export function differentPayment(previous: Fields, incoming: Fields) {
  return (['amount', 'bank', 'paymentApp', 'utr'] as const).some(key =>
    previous[key] && incoming[key] && previous[key].value !== incoming[key].value);
}

/** Local, source-limited help. Unknown questions explicitly identify the unavailable answer. */
export function localReply(text: string, previous: string, next: string): string {
  const kind = requestKind(text);
  if (kind === 'repeat' || kind === 'slow') return previous || next;
  if (kind === 'skip') return "That's okay. You can leave that detail out.";
  if (kind === 'correction') return ["Let's check that correction on your complaint.", next].filter(Boolean).join(' ');
  if (kind === 'statement') return ['I can still help write your complaint here.', next].filter(Boolean).join(' ');
  let answer = OFFLINE;
  if (kind === 'question') {
    if (/(?:what (?:is|does)|meaning|kya|क्या|मतलब)/iu.test(text) && /(?:\butr\b|यूटीआर|यू टी आर)/iu.test(text))
      answer = 'A UTR is the Unique Transaction Reference. You can find it in the transaction details in your banking or payment app.';
    else if (/(?:should|first|pehle|पहले)/iu.test(text) && /bank|बैंक/iu.test(text))
      answer = "Contact your bank promptly through its official app or the number on your card. You can also report the fraud to 1930.";
    else if (/(?:is (?:this|it|that) a scam|(?:scam|fraud|स्कैम|धोखा) (?:hai|है))/iu.test(text))
      answer = "I can't verify who contacted you. Avoid sending money or sharing an OTP or PIN. What did they ask you to do?";
  }
  return answer.endsWith('?') ? answer : [answer, next].filter(Boolean).join(' ');
}
