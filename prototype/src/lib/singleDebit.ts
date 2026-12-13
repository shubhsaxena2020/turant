import { transcriptFields } from './conversation';
import { enterPayment } from './evidence';
import { foldDigits } from './extract';
import { portalDate, portalTime } from './format';
import type { MissionLedger, MissionSnapshot } from './mission';
import type { Report, Source } from './report';
import { buildPacket } from './filings';

/** Draft only from an affirmative account of one loss. Leave ambiguous stories in guided review. */
export function singleDebitDraft(report: Report, text: string, source: Source, now = new Date()) {
  const said = foldDigits(text);
  if (!/\b(?:lost|debited|deducted|stolen|taken|went missing|sent|transferred|paid|gaye|kat gaye|nikal gaye)\b|कट गए|कट गये|चले गए|पैसे गए|निकले/i.test(said)
    || /\b(?:if|almost|nearly|might|never|didn.t|did not|not|no money|failed|declined|pending|credited|balance|twice|multiple|two payments|two transfers)\b|नहीं|नही|\bnahi\b/i.test(said)
    || (said.match(/(?:₹|\b(?:inr|rs\.?))\s*\d/gi) ?? []).length > 1) return null;
  const heard = transcriptFields(text, report.lang, source, now, 0.5);
  const fields = { ...report.fields, ...heard };
  if (!heard.amount || heard.amount.confidence < 0.7 || heard.amount.currency && heard.amount.currency !== 'INR') return null;
  const ledger = enterPayment({ amount: String(heard.amount.value), direction: 'debit',
    bank: String(fields.bank?.value ?? ''), referenceLabel: 'UTR', reference: String(fields.utr?.value ?? '') }, report.id + '-statement', now);
  const row = ledger.transactions[0];
  if (!row) return null;
  ledger.singleDebit = true;
  const origin = ledger.evidence[0];
  origin.label = 'Your report';
  origin.location = source === 'voice' ? 'Spoken statement' : 'Typed statement';
  row.decision = 'disputed';
  row.rail = fields.paymentApp ? String(fields.paymentApp.value) : null;
  if (fields.time) {
    const iso = String(fields.time.value);
    const date = portalDate(iso), time = portalTime(iso);
    row.time = { text: [date, time].filter(Boolean).join(' '), precision: time ? 'minute' : 'date' };
  }
  if (/\b(?:clicked? (?:on )?(?:a |the )?link|link click)\b|लिंक.*क्लिक/i.test(said)) {
    ledger.narrative.push('I clicked a link.');
    fields.scamType ??= { value: 'other', source, confidence: 0.8 };
  }
  for (const field of ['time', 'rail'] as const) if (row[field]) {
    row.origins.push({ field, sourceId: origin.id, location: origin.location, status: 'observed' });
  }
  return { fields, ledger };
}

/** Only fill gaps on the same debit after the person checks the proposed proof. */
export function supplementDebit(ledger: MissionLedger, proof: MissionLedger): MissionLedger | null {
  const [row] = ledger.transactions, [observed] = proof.transactions;
  if (!row || !observed || ledger.transactions.length !== 1 || proof.transactions.length !== 1
    || observed.direction !== 'debit' || observed.status !== 'posted' || observed.amountMinor !== row.amountMinor
    || observed.currency !== row.currency || (observed.bank && row.bank && observed.bank !== row.bank)
    || (row.reference && observed.reference && row.reference.value !== observed.reference.value)) return null;
  const reference = !row.reference && observed.reference?.label.toUpperCase() === 'UTR' ? observed.reference : row.reference;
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
  return [
    field('Report Financial Fraud', 'Citizen login', '', 'Choose Financial Fraud on the official portal. Enter your mobile number, OTP and captcha there.'),
    field('Complaint category', 'Category and subcategory', '', 'Choose the financial fraud category and subcategory as shown on the portal.'),
    field('Incident details', 'Incident date and time', s.fields.time ? row?.time?.text : ''),
    field('Incident details', 'Incident description', description, 'Describe what happened in at least 200 characters.'),
    field('Financial transaction', 'Bank, wallet or merchant', row?.bank ?? ''),
    field('Financial transaction', '12-digit transaction ID or UTR', row?.reference?.value.match(/^\d{12}$/)?.[0], 'Find the transaction ID in your bank or payment app.'),
    field('Financial transaction', 'Transaction date', row?.time?.text.split(' ')[0]),
    field('Financial transaction', 'Fraud amount in rupees', row?.amountMinor != null ? String(row.amountMinor / 100) : ''),
    field('Evidence', 'Supporting files', '', 'Attach relevant evidence on the portal, up to 10 MB per file.'),
    field('Suspect details', 'Known suspect details', '', 'Enter any known suspect details as shown on the portal.'),
    field('Complainant details', 'Identification', '', 'Enter your details and upload a national ID image on the portal, up to 5 MB.'),
    field('Preview and submit', 'Portal acknowledgement', '', 'Review the official form and submit it yourself. Return here with the acknowledgement number.'),
  ];
}
