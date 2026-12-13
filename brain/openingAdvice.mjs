// A first report can get a useful, fixed sentence while the model records the
// details. Never interpolate draft fields or identifiers into the spoken line.
export function openingAdvice({ messages, lang, report, mission }) {
  if (mission || messages.length !== 1 || !['en-IN', 'hi-IN'].includes(lang)) return '';
  const text = messages[0].content;
  const hindi = /[\u0900-\u097F]/u.test(text);
  // A warning about a requested code does not imply that one was shared.
  if (/\b(?:caller|scammer|someone on the phone)\b/i.test(text) && /\b(?:ask(?:ed|ing)?(?: me)? for|wants?) (?:my|the|an?) (?:otp|one[- ]time (?:password|code))\b/i.test(text))
    return 'Never give the caller your one-time password.';
  if (!report?.bank || !report.amount) return '';
  // Leave questions, denials, hypothetical examples and prior contact to the
  // normal conversational path. Only act on a first-person payment account.
  if (/[?？]|\b(?:if|suppose|example|already|never|didn.t|did not|no money|no loss|not fraud|reported|contacted)\b|अगर|मान लो|नहीं|पहले ही|शिकायत कर/u.test(text.toLowerCase())) return '';
  const ownDebit = /\bi (?:lost|was charged|was debited)\b|\bmy\b[^.!?]{0,65}\b(?:account|card) was (?:debited|charged)\b|\b(?:left|taken from) my\b/i.test(text);
  const ownHindiDebit = /मेरे?[^।?!]{0,50}(?:अकाउंट|खाते?|बैंक) से/u.test(text);
  if (!ownDebit && !ownHindiDebit) return '';
  return hindi ? 'अगर भुगतान संदिग्ध है, तो तुरंत अपने बैंक के आधिकारिक ऐप से इसकी सूचना दें।'
    : 'If you suspect payment fraud, report it through your bank’s official app now.';
}
