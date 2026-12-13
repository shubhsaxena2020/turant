import { BANK_SITES } from './tools.mjs';

// These lines use the same reporting channels as SYSTEM_PROMPT. They contain
// no caller-supplied identifiers and do not confirm a debit or take an action.
export const openingLines = {
  'en-IN': {
    payment: 'For suspected payment fraud, call 1930 now and notify your bank.',
    code: 'Never give the caller your one-time password.',
  },
  'hi-IN': {
    payment: 'पैसों की धोखाधड़ी का शक है तो अभी 1930 पर कॉल करें और अपने बैंक को बताएं।',
    code: 'कॉलर को अपना ओटीपी कभी न बताएं।',
  },
};

export function openingAdvice({ messages, lang, report, mission }) {
  if (mission || !messages.length || !Object.hasOwn(openingLines, lang)) return '';
  const text = messages.at(-1).content.toLowerCase();
  if (/\b(?:suppose|example|imagine|hypothetical)\b|मान लो/u.test(text)) return '';
  // A correction is safe to read back even on a later turn when the words
  // naming the debited bank and the parsed field agree on one directory name.
  const correction = text.split(/\b(?:actually|sorry|correction|i meant)\b/u);
  if (lang === 'en-IN' && correction.length > 1 && !/[?？]|\b(?:if|maybe|perhaps|might)\b/u.test(text)) {
    const tail = correction.at(-1);
    const clause = tail.match(/^[\s,:-]*(?:(?:the|my) debited (?:account|bank)|(?:the|my) bank) (?:is|was) (?:with |at )?([a-z ]+?)(?=\s*[.,!]|$)/u);
    if (clause && !/\b(?:no|not|but|wrong|instead|bank|account|meant)\b/u.test(tail.slice(clause[0].length))) {
      const stated = clause[1].trim();
      const bank = BANK_SITES.find(([, name]) => name === report?.bank &&
        [stated, stated + ' bank'].includes(name.toLowerCase()));
      if (bank && stated !== 'yes') return 'I heard ' + bank[1] + ' as the bank you meant.';
    }
  }
  if (messages.length !== 1) return '';
  const lines = openingLines[/[\u0900-\u097f]/u.test(text) ? 'hi-IN' : lang];
  if (/\b(?:already|reported|contacted|i called)\b|पहले ही|कर चुक|कर लिय/u.test(text)) return '';

  const caller = /\b(?:caller|scammer|someone on the phone)\b|कॉलर|फोन करने वाल/u.test(text);
  const asksForCode = /\b(?:asking|asked|asks|wants?) (?:me )?(?:for )?(?:my|the|an?) (?:otp|one[- ]time (?:password|code))\b|(?:ओटीपी|otp) (?:मांग|माँग)/u.test(text);
  if (caller && asksForCode && !/\b(?:never|didn't|did not|shared|gave|sent)\b|नहीं|दे दिया/u.test(text)) return lines.code;

  if (/\b(?:if|never|didn't|did not|didn’t|no money|no loss|not fraud)\b|अगर|नहीं/u.test(text)) return '';
  // A question about the order of the two official reporting channels is
  // answerable without knowing whether this person has actually lost money.
  if (/(?:\b1930\b|१९३०)/u.test(text) && /\bbank\b|बैंक/u.test(text) && /\b(?:call|report|contact)\b|कॉल|शिकायत/u.test(text) &&
    /(?:should i|do i|which).{0,90}\bfirst\b|(?:क्या|चाहिए).{0,80}पहले|पहले.{0,80}(?:चाहिए|करूँ|करूं)/u.test(text)) return lines.payment;

  if (/[?？]/u.test(text) && !/(?:what (?:should|can|do) i do(?: now| next)?|क्या करूँ|क्या करूं)\s*[?？]$/u.test(text)) return '';
  const lostMoney = /\bi lost (?:about |around )?(?:money\b|₹\s*\d|(?:\d|one\b|two\b|three\b|four\b|five\b|six\b|seven\b|eight\b|nine\b|ten\b|a hundred\b|a thousand\b)[^.!?]{0,70}\b(?:rupees?|from my (?:bank|account|card))\b)/u.test(text);
  const debit = /\bmy\b[^.!?]{0,60}\b(?:account|card) was (?:debited|charged)\b|\b(?:left|taken from) my\b/u.test(text);
  const hindiDebit = /मेरे?[^।?!]{0,50}(?:अकाउंट|खाते?|बैंक) से/u.test(text);
  const suspicious = /\b(?:fraud|scam|scammer|phishing|qr|kyc|unauthori[sz]ed|unexpected|refund)\b|धोखा|फर्जी|फ़र्ज़ी|फ्रॉड|रिफंड|रिफ़ंड|अपडेट.{0,30}कॉल/u.test(text);
  const inducedPayment = /\bi (?:sent|transferred|paid|approved)\b/u.test(text) &&
    /\b(?:tricked|pressured|forced) me\b|\bmade me (?:install|transfer|pay|send|share)\b/u.test(text);
  if (inducedPayment && report?.amount) return lines.payment;
  if (debit && suspicious) return lines.payment;
  if (lostMoney && (suspicious || (report?.amount && report.bank))) return lines.payment;
  if (hindiDebit && report?.amount && (suspicious || /कट गए|कट गये|निकाल लिए|निकल गए/u.test(text))) return lines.payment;
  return '';
}
