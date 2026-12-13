import { ambiguousAmounts, differentPayment, mentionsOtherPayments, paymentStatements, transcriptFields } from './conversation';
import { enterPayment, reconcileEvidence, sourceKey } from './evidence';
import { foldDigits, type ScamType } from './extract';
import { portalDate, portalTime } from './format';
import { emptyLedger, type MissionLedger, type MissionSnapshot } from './mission';
import type { Fields, Report, Source } from './report';
import { buildPacket } from './filings';
import { notesToExtraction } from './agent';

/** A model note may recall context only when the person's own words support the same value. */
export function supportedNoteFields(notes: string[], words: string[], report: Report, source: Source, now = new Date()): Fields {
  const proposed = notesToExtraction(notes, now);
  const heard = words.map(text => transcriptFields(text, report.lang, source, now));
  const supported: Fields = {};
  for (const key of ['bank', 'paymentApp', 'scamType'] as const) {
    const note = proposed[key];
    const match = note && heard.find(fields => fields[key]?.value === note.value);
    if (match?.[key]) supported[key] = match[key];
  }
  return supported;
}

/** Draft only from an affirmative account of one loss. Leave ambiguous stories in guided review. */
export function singleDebitDraft(report: Report, text: string, source: Source, now = new Date()) {
  const said = foldDigits(text);
  const loss = /\b(?:lost|debited|deducted|stolen|taken|went missing|gaye|gaya|nikle|kate)\b|कट गए|कट गये|कटे|चले गए|पैसे गए|निकले/i.test(said);
  const trickedPayment = /\b(?:sent|transferred|paid)\b/i.test(said) && /\b(?:scam(?:med|mer)?|fraud|tricked|fake)\b/i.test(said);
  if (!(loss || trickedPayment)
    || /\b(?:if|almost|nearly|might|never|no money|failed|declined|pending|credited|balance|twice|multiple|two payments|two transfers)\b|(?:didn.t|did not|not|wasn.t|was not|haven.t|have not)\s+(?:been\s+)?(?:lose|lost|debited|taken|sent|transferred|paid)|(?:नहीं|नही|nahi)\s*(?:गए|गये|कटे|gaye|kate)|\b(?:gaye|kate) nahi\b/i.test(said)
    || /\d[\d,.]*\s*(?:and|plus|aur|और)\s*(?:₹|Rs\.?)?\s*\d/i.test(said)
    || paymentStatements(text, report.lang, source, now).length > 1
    || ambiguousAmounts(said) || mentionsOtherPayments(said)) return null;
  const heard = transcriptFields(text, report.lang, source, now, 0.5);
  if (!heard.amount || heard.amount.confidence < 0.7 || heard.amount.currency && heard.amount.currency !== 'INR') return null;
  if (report.fields.amount && differentPayment(report.fields, heard)) return null;
  return statedDebit({ ...report.fields, ...heard }, said, source, report.id + '-statement', now);
}

/** Chat path: the person's own typed or spoken messages, taken together, describe one debit. */
export function chatDebitDraft(report: Report, words: string[], source: Source, now = new Date()) {
  const said = foldDigits(words.join('. '));
  const fields: Fields = { ...report.fields };
  for (const w of words) Object.assign(fields, transcriptFields(w, report.lang, source, now, 0.5));
  const amount = fields.amount;
  if (!amount || amount.confidence < 0.7 || amount.currency && amount.currency !== 'INR' || !fields.bank) return null;
  const result = statedDebit(fields, said, source, report.id + '-statement', now);
  const story = words.map(w => w.trim()).filter(Boolean).join(' ').slice(0, 600);
  if (result && story && !/\b(?:otp|pin|cvv|password|passcode)\b/i.test(story)) result.ledger.narrative.push(story);
  return result;
}

function statedDebit(fields: Fields, said: string, source: Source, id: string, now: Date) {
  // The general extractor also recognizes unlabelled twelve-digit references.
  // At intake those can be complaint acknowledgements. Accept only a labelled UTR.
  const utr = /(?:\bu\s*t\s*r\b|यू\s*टी\s*आर)\s*(?:(?:number|no\.?|नंबर|संख्या)\s*)?(?:(?:is|was|hai|है)\s*)?[:#=-]?\s*((?:\d[ -]?){11}\d)(?![ -]?\d)/i.exec(said);
  const reference = utr ? utr[1].replace(/[ -]/g, '') : '';
  const ledger = enterPayment({ amount: String(fields.amount!.value), direction: 'debit',
    bank: String(fields.bank?.value ?? ''), referenceLabel: 'UTR', reference }, id, now);
  const row = ledger.transactions[0];
  if (!row) return null;
  if (reference) fields.utr = { value: reference, confidence: 1, source };
  else delete fields.utr;
  ledger.singleDebit = true;
  const origin = ledger.evidence[0];
  origin.label = 'Your report';
  origin.location = source === 'voice' ? 'Spoken statement' : 'Typed statement';
  row.decision = 'disputed';
  if (fields.paymentApp) row.paymentApp = String(fields.paymentApp.value);
  if (/\bUPI\b|यूपीआई/i.test(said)) row.rail = 'UPI';
  if (fields.time) {
    const iso = String(fields.time.value);
    const date = portalDate(iso), time = portalTime(iso);
    row.time = { text: [date, time].filter(Boolean).join(' '), precision: time ? 'minute' : 'date' };
  }
  const clickedLink = said.split(/[,;.!?।]/).some(part =>
    /\b(?:i clicked (?:on )?(?:a |the )?link|link click kiya)\b|लिंक.*क्लिक किया/i.test(part)
    && !/\b(?:not|never|nahi|nahin)\b|नहीं|नही/i.test(part));
  if (clickedLink) {
    ledger.narrative.push('I clicked a link.');
    fields.scamType ??= { value: 'other', source, confidence: 0.8 };
  }
  if (fields.scamType) row.scamType = fields.scamType.value as ScamType;
  for (const field of ['time', 'rail', 'paymentApp', 'scamType'] as const) if (row[field]) {
    row.origins.push({ field, sourceId: origin.id, location: origin.location, status: 'observed' });
  }
  return { fields, ledger };
}

/** Stage possible payments for review. Only facts from the same clause enter a new row. */
export function reviewPaymentStory(report: Report, text: string, source: Source, prior?: MissionLedger, now = new Date()) {
  const parts = paymentStatements(foldDigits(text), report.lang, source, now);
  const existing = prior?.transactions ?? [];
  const another = /\b(?:another|separately|second|different payment)\b|दूसर[ाीे]/iu.test(text);
  const debit = /\b(?:lost|debited|deducted|stolen|taken|sent|transferred|paid|left my|took|charged?|gaye|kate)\b|कटे|कट गए|गए|गये|निकले/i;
  const repeated = parts.length === 1 && /\btwice\b|\b(?:two|both|multiple)\s+(?:payments|debits|transfers|transactions)\b/i.test(text);
  const existingPayment = existing.length > 0 || !!report.fields.amount;
  const bankOnly = !parts.length && existingPayment && mentionsOtherPayments(text)
    && !/\b(?:mine|legitimate|rent)\b|मेरा था|मेरी थी/i.test(text) && !!transcriptFields(text, report.lang, source, now).bank;
  if (!parts.length && !bankOnly) return null;
  const unclear = bankOnly || repeated || parts.some(part => ambiguousAmounts(part.text));
  const correction = existingPayment && /^(?:actually|correction|sorry|no,? it was)[ ,]/i.test(text.trim());
  if (!debit.test(text) && !bankOnly && !repeated && !(existingPayment && another) && !correction) return null;
  if (parts.length === 1 && !unclear) {
    const first = parts[0].fields;
    if (existing.length) {
      if (!another && existing.some(row => row.amountMinor === Math.round(Number(first.amount!.value) * 100)
        && (!first.bank || !row.bank || row.bank === first.bank.value)
        && (!first.paymentApp || !row.paymentApp || row.paymentApp === first.paymentApp.value)
        && (!first.utr || !row.reference || row.reference.value === first.utr.value))) return null;
    } else if (!report.fields.amount || !another && !differentPayment(report.fields, first)) return null;
  }
  let ledger = prior ?? emptyLedger();
  if (!prior && report.fields.amount && (!report.fields.amount.currency || report.fields.amount.currency === 'INR')) {
    const previous = statedDebit({ ...report.fields }, '', report.fields.amount.source, report.id + '-statement', now);
    if (previous) {
      previous.ledger.transactions[0].decision = 'pending';
      ledger = reconcileEvidence(ledger, previous.ledger);
    }
  }
  const before = ledger.evidence.length;
  const storyId = sourceKey(text.trim());
  for (const [index, part] of parts.entries()) {
    if (repeated || ambiguousAmounts(part.text)) continue;
    if (/\b(?:balance|credit(?:ed)?|refund(?:ed)?|failed|declined|pending|almost|never|did not|didn't|no money|if)\b|नहीं गए/i.test(part.text)
      || part.fields.amount?.currency && part.fields.amount.currency !== 'INR') continue;
    if (!debit.test(part.text) && !(existingPayment && another) && !correction && !/^(?:₹|inr\b|rs\b|\d)/i.test(part.text.trim())) continue;
    const id = report.id + '-payment-' + storyId + '-' + index;
    const candidate = statedDebit(part.fields, part.text, source, id, now);
    if (!candidate) continue;
    if (correction && !another && prior?.singleDebit && existing.length === 1 && parts.length === 1
      && Object.keys(part.fields).every(key => key === 'amount')) {
      const [old] = existing, [update] = candidate.ledger.transactions;
      return { ...prior, evidence: [...prior.evidence.filter(e => e.id !== id), ...candidate.ledger.evidence],
        transactions: [{ ...old, amountMinor: update.amountMinor, sourceIds: [...new Set([...old.sourceIds, ...update.sourceIds])],
          origins: [...old.origins.filter(o => o.field !== 'amountMinor'), ...update.origins.filter(o => o.field === 'amountMinor')] }] };
    }
    candidate.ledger.transactions[0].decision = 'pending';
    ledger = reconcileEvidence(ledger, candidate.ledger);
  }
  if (ledger.evidence.length === before && !unclear) return parts.length > 1 && prior ? prior : null;
  const reviewed = { ...ledger };
  if (unclear) reviewed.issues = [...new Set([...ledger.issues, 'Enter each unclear payment separately with its own amount and bank.'])];
  delete reviewed.singleDebit;
  return reviewed;
}

/** Only fill gaps on the same debit after the person checks the proposed proof. */
export function supplementDebit(ledger: MissionLedger, proof: MissionLedger): MissionLedger | null {
  const [row] = ledger.transactions, [observed] = proof.transactions;
  if (!row || !observed || ledger.transactions.length !== 1 || proof.transactions.length !== 1) return null;
  const referenceOnly = observed.amountMinor === null && observed.direction === 'unknown' && observed.status === 'unknown' && !!observed.reference;
  if ((!referenceOnly && (observed.direction !== 'debit' || observed.status !== 'posted'))
    || (observed.amountMinor !== null && (observed.amountMinor !== row.amountMinor || observed.currency !== row.currency))
    || (observed.bank && row.bank && observed.bank !== row.bank)
    || (row.reference && observed.reference && row.reference.value !== observed.reference.value)) return null;
  const reference = !row.reference && observed.reference && /^(?:UTR|यूटीआर)$/i.test(observed.reference.label) ? observed.reference : row.reference;
  const time = row.time ?? observed.time;
  if (reference === row.reference && time === row.time) return null;
  const origins = observed.origins.filter(o => (o.field === 'reference' && reference !== row.reference) || (o.field === 'time' && time !== row.time));
  return { ...ledger, evidence: [...ledger.evidence, ...proof.evidence.filter(s => !ledger.evidence.some(e => e.id === s.id))],
    transactions: [{ ...row, reference, time, sourceIds: [...new Set([...row.sourceIds, ...observed.sourceIds])],
      origins: [...row.origins, ...origins] }] };
}

export const PORTAL_MANUAL = 'https://cybercrime.gov.in/UploadMedia/MHA-CitizenManualReportOtherCyberCrime-v10.pdf';
export const PORTAL_HOME = 'https://cybercrime.gov.in/';

/** Public NCRP manual sections and filing checklist. Private inputs stay on the portal. */
export function portalGuide(s: MissionSnapshot) {
  const row = s.transactions[0];
  const packet = buildPacket(s, { channel: 'portal' });
  const description = packet.rows.find(r => r.key === 'description')?.value;
  const field = (screen: string, label: string, value = '', hint = 'As shown on the portal.') => ({ screen, label, value, hint });
  const suspectPhone = String(s.fields.suspectPhone?.value || '');
  const ref = row?.reference;
  const transactionId = ref && /^(?:utr|यूटीआर|transaction id|txn id)$/i.test(ref.label) && /^\d{12}$/.test(ref.value) ? ref.value : '';
  return [
    field('Report Financial Fraud', 'Start a complaint', '', 'Choose Financial Fraud on the official portal. Read the filing notice and continue as shown on the portal.'),
    field('Citizen login', 'Mobile number, OTP and captcha', '', 'Enter these directly on the portal.'),
    field('Complaint category', 'Category and subcategory', '', 'Choose the financial fraud category and subcategory as shown on the portal.'),
    field('Incident details', 'Incident date and time', s.fields.time ? row?.time?.text : ''),
    field('Incident details', 'Incident description', description, 'Describe what happened in at least 200 characters.'),
    field('Incident details', 'Bank, wallet or merchant', row?.bank ?? ''),
    field('Incident details', '12-digit transaction ID or UTR', transactionId, 'Find the transaction ID in your bank or payment app.'),
    field('Incident details', 'Transaction date', row?.time?.precision === 'date' ? row.time.text : row?.time?.text.replace(/\s*\b\d{1,2}:\d{2}.*$/, '').trim()),
    field('Incident details', 'Fraud amount in rupees', row?.amountMinor != null ? String(row.amountMinor / 100) : ''),
    field('Incident details', 'Supporting files', '', 'Attach relevant evidence on the portal, up to 10 MB per file.'),
    field('Suspect details', 'Known suspect details', suspectPhone, 'Enter any known suspect details as shown on the portal.'),
    field('Complainant details', 'Identification', '', 'Enter your details and upload a national ID image on the portal, up to 5 MB.'),
    field('Preview and submit', 'Portal acknowledgement', '', 'Review the official form and submit it yourself. Return here with the acknowledgement number.'),
  ];
}
