import { detectIntent, extractFields, parseCorrection, type Extraction } from './extract';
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
export function spokenFacts(text: string, lang: string, now = new Date()): { ext: Extraction; corrected: boolean } {
  const kind = requestKind(text);
  if (kind === 'correction') {
    const c = parseCorrection(text, { now, lang });
    if (c) return { ext: { [c.field]: { value: c.value, confidence: c.confidence } }, corrected: true };
  }
  const statements = text.split(/(?<=[.!?।])\s+/u).filter(s => requestKind(s) === 'statement').join(' ');
  const hits = statements ? extractFields(statements, { now, lang }) : {};
  return { ext: Object.fromEntries(Object.entries(hits).filter(([,v]) => v.confidence >= 0.7)), corrected: false };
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
