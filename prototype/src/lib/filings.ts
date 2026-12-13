import { directoryEntry } from '../components/actions/builders';
import { foldDigits } from './extract';
import { formatINR, formatMoney, maskAccount } from './format';
import type { MissionSnapshot, Recipient, Transaction } from './mission';
import { disputed, missionTotals } from './missionLedger';
import { trailText } from './trail';
import { scamLabel } from '../i18n/strings';

export const PORTAL_CHECKLIST = 'https://www.cybercrime.gov.in/webform/Crime_AuthoLogin.aspx';
export type FilingLanguage = 'en' | 'hi';
export interface FilingField {
  key: string;
  label: string;
  /** Missing values are empty. Display prompts must never become copyable field values. */
  value: string;
}
export interface FilingTimes {
  /** Only times the person confirmed. Capture, publication and handoff timestamps are different events. */
  alertReceivedAt?: string;
  reportedAt?: string;
}

const translation = (lang: FilingLanguage) => (en: string, hi: string) => lang === 'hi' ? hi : en;
const bankKey = (bank?: string | null) => (directoryEntry(bank || '')?.name || bank || '').trim().toLowerCase();

export function filingBanks(s: MissionSnapshot): string[] {
  const names = s.transactions.length
    ? s.transactions.filter(disputed).map(row => row.bank || '')
    : [String(s.fields.bank?.value || '')];
  return [...new Map(names.map(name => [bankKey(name), name])).values()];
}

// Free text is optional. A credential-bearing sentence or source label is safer to omit than to partially redact.
function publicText(value?: string | null): string {
  const text = value?.trim().replace(/\s+/g, ' ') || '';
  const folded = foldDigits(text);
  if (/(?:otp|o\.t\.p|pin\b|cvv|passcode|one[- ]time (?:code|password)|ओटीपी|पिन|सीवीवी)/i.test(folded)
      && /\d{3}/.test(folded.replace(/[\s.-]/g, ''))) return '';
  if (/(?:password|passphrase|पासवर्ड)/i.test(folded)) return '';
  return text;
}

function selection(s: MissionSnapshot, recipient: Recipient) {
  const banks = filingBanks(s);
  const bank = recipient.channel === 'bank' ? recipient.bank ?? (banks.length === 1 ? banks[0] : undefined) : undefined;
  const ambiguous = recipient.channel === 'bank' && bank === undefined && banks.length > 1;
  const allDebits = s.transactions.filter(disputed);
  const debits = allDebits.filter(r => !ambiguous && (bank === undefined || bankKey(r.bank) === bankKey(bank)));
  const ids = new Set(debits.map(r => r.id));
  const credits = s.transactions.filter(r => r.direction === 'credit' && r.status === 'posted'
    && r.decision === 'recovered' && r.currency === 'INR' && Number.isSafeInteger(r.amountMinor)
    && r.amountMinor! > 0 && r.linkedDebitId && ids.has(r.linkedDebitId));
  return { bank, ambiguous, debits, credits, entireCase: debits.length === allDebits.length,
    totals: missionTotals([...debits, ...credits]) };
}

function sourceList(s: MissionSnapshot, row: Transaction, lang: FilingLanguage): string[] {
  const tr = translation(lang);
  return s.evidence.filter(source => row.sourceIds.includes(source.id)).map(source => {
    const label = publicText(source.label) || tr('Source', 'स्रोत') + ' ' + (1 + s.evidence.indexOf(source));
    const location = publicText(source.location);
    return location ? label + ' (' + location + ')' : label;
  });
}

function paymentName(index: number, lang: FilingLanguage) {
  return (lang === 'hi' ? 'भुगतान ' : 'Payment ') + (index + 1);
}

function recipientName(recipient: Recipient, lang: FilingLanguage) {
  const tr = translation(lang);
  if (recipient.channel === 'bank') return publicText(recipient.bank) || tr('My bank', 'मेरा बैंक');
  return recipient.channel === 'portal' ? tr('National Cybercrime Reporting Portal', 'राष्ट्रीय साइबर अपराध रिपोर्टिंग पोर्टल') : '1930';
}

export function buildPacket(s: MissionSnapshot, recipient: Recipient, language: FilingLanguage = 'en', times: FilingTimes = {}) {
  const tr = translation(language);
  const selected = selection(s, recipient);
  const { debits, credits, totals } = selected;
  const target = { ...recipient, bank: selected.bank };
  const dest = recipientName(target, language);
  const portal = recipient.channel === 'portal';
  const subject = portal ? tr('Financial fraud worksheet', 'वित्तीय धोखाधड़ी की शिकायत का मसौदा')
    : recipient.channel === 'call1930' ? tr('1930 reporting notes', '1930 पर शिकायत के लिए नोट्स')
    : tr('Payment dispute', 'भुगतान संबंधी शिकायत') + ' · ' + dest;
  const rows: FilingField[] = [];
  const missing: string[] = [];
  const add = (key: string, label: string, value?: string | null) => {
    const safe = publicText(value);
    rows.push({ key, label, value: safe });
    if (!safe) missing.push(label);
  };
  const legacy = !s.transactions.length && !s.evidence.length
    && (recipient.channel !== 'bank' || !recipient.bank || !s.fields.bank || bankKey(String(s.fields.bank.value)) === bankKey(recipient.bank));
  const field = (key: keyof typeof s.fields) => s.fields[key] ? String(s.fields[key]!.value) : '';
  const hasLegacyAmount = legacy && !!s.fields.amount && Number.isFinite(Number(s.fields.amount.value));
  const legacyAmount = hasLegacyAmount ? formatMoney(Number(s.fields.amount!.value), s.fields.amount!.currency) : '';
  const ready = !selected.ambiguous && (debits.length > 0 || (legacy && Object.keys(s.fields).length > 0));
  const refLabel = tr('Transaction reference', 'लेन-देन का संदर्भ');
  const amountLabel = tr('Amount', 'राशि');
  const bankLabel = tr('Bank / wallet / merchant', 'बैंक / वॉलेट / व्यापारी');
  const timeLabel = tr('Transaction date / time', 'लेन-देन की तारीख / समय');
  // Narratives have case-wide scope in schema v1. A statement about all payments cannot follow a subset.
  const hasOtherDebit = s.transactions.some(row => row.direction === 'debit' && !debits.includes(row));
  const narrative = selected.entireCase && !selected.ambiguous ? s.narrative.map(publicText).filter(line =>
    line && !(hasOtherDebit && /\b(?:both|all|every|each)\b|दोनों|सभी|सारे/i.test(line))) : [];
  const displayedGross = legacy ? legacyAmount : formatINR(totals.grossMinor / 100);
  const intro = portal || recipient.channel === 'call1930'
    ? tr('I wish to report a suspected financial fraud.', 'मैं संदिग्ध वित्तीय धोखाधड़ी की शिकायत दर्ज कराना चाहता/चाहती हूँ।')
    : tr('Please investigate the payments listed below and advise whether the funds can be recovered.',
        'कृपया नीचे दिए गए भुगतानों की जाँच करें और बताएँ कि रकम वापस पाने के लिए क्या किया जा सकता है।');
  if (ready) {
    if (portal) {
      add('incidentTime', tr('Incident date and time', 'घटना की तारीख और समय'), field('time'));
      const description = [intro, ...narrative, displayedGross && tr('Disputed amount', 'विवादित राशि') + ' ' + displayedGross + '.',
        tr('Please review the transaction details in this complaint and investigate where the funds went. Please provide an acknowledgement and let me know how to give the investigating officer any additional records.',
          'कृपया शिकायत में दिए गए लेन-देन के विवरण की जाँच करें और पता लगाएँ कि रकम कहाँ गई। मुझे शिकायत की पावती दें और बताएँ कि जाँच अधिकारी को अतिरिक्त दस्तावेज़ कैसे दिए जा सकते हैं।')];
      add('description', tr('Incident details', 'घटना का विवरण'), description.filter(Boolean).join(' ').replace(/[#$@^*\x60’‘~|!]/g, ' '));
    } else {
      if (narrative.length) add('narrative', tr('What happened', 'मेरा विवरण'), narrative.join(' '));
    }
    if (!narrative.length) missing.push(tr('How you approved or discovered the payment', 'आपने भुगतान कैसे मंज़ूर किया या आपको इसकी जानकारी कैसे हुई'));
    if (legacy) {
      add('bank', bankLabel, field('bank'));
      add('amount', amountLabel, legacyAmount);
      add('time', timeLabel, field('time'));
      add('utr', 'UTR', field('utr'));
      if (s.fields.paymentApp) add('paymentApp', tr('Payment app', 'भुगतान ऐप'), field('paymentApp'));
    }
    for (const [index, row] of debits.entries()) {
      const prefix = paymentName(index, language) + ' · ';
      add(row.id + '.bank', prefix + bankLabel, row.bank);
      add(row.id + '.amount', prefix + amountLabel, formatINR(row.amountMinor! / 100));
      if (row.rail) add(row.id + '.rail', prefix + tr('Payment method', 'भुगतान का माध्यम'), row.rail);
      if (row.paymentApp) add(row.id + '.app', prefix + tr('Payment app', 'भुगतान ऐप'), row.paymentApp);
      if (row.scamType && row.scamType !== 'other') add(row.id + '.scam', prefix + tr('Reported fraud type', 'बताई गई धोखाधड़ी का प्रकार'), scamLabel(language === 'hi' ? 'hi-IN' : 'en-IN', row.scamType));
      add(row.id + '.time', prefix + timeLabel, row.time?.text);
      add(row.id + '.reference', prefix + (publicText(row.reference?.label) || refLabel), row.reference?.value);
      if (portal && (!row.reference || !/^(utr|यूटीआर|transaction id|txn id)$/i.test(row.reference.label) || !/^\d{12}$/.test(foldDigits(row.reference.value)))) {
        missing.push(prefix + tr('12-digit transaction ID / UTR', '12 अंकों की लेन-देन आईडी / UTR'));
      }
    }
    if (portal) {
      if (field('suspectUpi')) add('suspectUpi', tr('Reported UPI ID', 'बताई गई UPI आईडी'), field('suspectUpi'));
      if (field('suspectPhone')) add('suspectPhone', tr('Reported phone number', 'बताया गया फ़ोन नंबर'), field('suspectPhone'));
      if (field('suspectAccount')) add('suspectAccount', tr('Reported account ending', 'बताए गए खाते के अंतिम अंक'), maskAccount(field('suspectAccount')));
    }
    if (recipient.reference) add('complaintReference', tr('Complaint reference supplied for ', 'शिकायत का बताया गया संदर्भ · ') + dest, recipient.reference);
    if (recipient.channel === 'bank') {
      if (s.filingReferences?.call1930) add('call1930Reference', tr('1930 acknowledgement supplied by me', 'मेरे द्वारा बताई गई 1930 पावती'), s.filingReferences.call1930);
      if (s.filingReferences?.portal) add('portalReference', tr('Portal acknowledgement supplied by me', 'मेरे द्वारा बताई गई पोर्टल पावती'), s.filingReferences.portal);
    }
    add('alertTime', tr('When I received the bank alert', 'बैंक का अलर्ट मिलने का समय'), times.alertReceivedAt);
    add('reportedAt', tr('When I contacted ', 'संपर्क करने का समय · ') + dest, times.reportedAt);
    if (!legacy) {
      add('gross', tr('Gross disputed amount', 'कुल विवादित राशि'), displayedGross);
      add('recovered', tr('Confirmed recovered amount', 'वापस मिली पुष्ट राशि'), formatINR(totals.recoveredMinor / 100));
      add('outstanding', tr('Outstanding amount', 'शेष विवादित राशि'), formatINR(totals.outstandingMinor / 100));
    }
  }
  const version = tr('Version ', 'संस्करण ') + s.rev;
  const groups = debits.map((row, i) => {
    const sources = sourceList(s, row, language);
    const refunds = credits.filter(c => c.linkedDebitId === row.id).map(c =>
      tr('Recovery', 'वापसी') + ' ' + formatINR(c.amountMinor! / 100) + ' · ' +
      (sourceList(s, c, language).join(', ') || tr('Source details missing', 'स्रोत का विवरण उपलब्ध नहीं')));
    return [paymentName(i, language) + ' · ' + formatINR(row.amountMinor! / 100),
      ...(sources.length ? sources : [tr('Source details missing', 'स्रोत का विवरण उपलब्ध नहीं')]), ...refunds].join('\n');
  });
  const evidenceIndex = [tr('Evidence index', 'साक्ष्य सूची') + ' · ' + version + ' · ' + dest,
    tr('Sources supplied by the person reporting. Keep the originals.', 'शिकायतकर्ता ने ये स्रोत बताए हैं। मूल दस्तावेज़ सँभालकर रखें।'),
    ...groups].join('\n\n');
  const unavailable = selected.ambiguous ? tr('Choose a bank for this letter.', 'इस पत्र के लिए बैंक चुनें।')
    : tr('There is no confirmed disputed payment for this recipient.', 'इस प्राप्तकर्ता के लिए कोई विवादित भुगतान पुष्ट नहीं है।');
  const unknown = tr('Not provided', 'विवरण उपलब्ध नहीं');
  const moneyTrail = ready && recipient.channel === 'bank'
    ? trailText(s.trail, language, selected.entireCase ? undefined : debits.map(d => d.id)) : '';
  const draft = ready ? [subject + ' · ' + version, tr('For ', 'प्राप्तकर्ता · ') + dest, portal ? '' : intro,
    rows.map(r => r.label + ': ' + (r.value || unknown)).join('\n'),
    moneyTrail,
    portal ? tr('Enter your identity details and attach the ID and supporting evidence directly on the official portal.',
      'अपनी पहचान का विवरण, पहचान पत्र और संबंधित साक्ष्य सीधे आधिकारिक पोर्टल पर दें।')
      : tr('Please acknowledge this dispute and tell me how to follow up.', 'कृपया शिकायत की पावती दें और बताएँ कि मैं इसकी प्रगति कैसे जान सकता/सकती हूँ।')
  ].filter(Boolean).join('\n\n') : unavailable;
  return { rev: s.rev, recipient: target, subject, ready, rows, draft, evidenceIndex, missing, totals, moneyTrail };
}

export function buildPoliceLetter(s: MissionSnapshot, language: FilingLanguage = 'en') {
  const tr = translation(language);
  const packet = buildPacket(s, { channel: 'portal' }, language);
  const facts = packet.rows.filter(r => r.value && !['reportedAt', 'complaintReference'].includes(r.key));
  return [tr('To the Cyber Crime Police Station', 'सेवा में, साइबर अपराध पुलिस थाना'),
    tr('Subject: Suspected financial fraud', 'विषय: संदिग्ध वित्तीय धोखाधड़ी') + ' · ' + tr('Version ', 'संस्करण ') + s.rev,
    s.transactions.some(disputed) || (!s.transactions.length && (s.fields.amount || s.fields.utr))
      ? tr('Please investigate the following payments and trace the receiving account.', 'कृपया इन भुगतानों की जाँच कर प्राप्तकर्ता खाते का पता लगाएँ।')
      : tr('Please investigate the available details of this incident.', 'कृपया घटना के उपलब्ध विवरण की जाँच करें।'),
    facts.map(r => r.label + ': ' + r.value).join('\n'), trailText(s.trail, language),
    tr('Please acknowledge receipt of this complaint.', 'कृपया इस शिकायत की पावती दें।')].filter(Boolean).join('\n\n');
}

function rowDetails(s: MissionSnapshot, row: Transaction, index: number, lang: FilingLanguage) {
  const identity = row.reference ? publicText(row.reference.label + ' ' + row.reference.value) : '';
  return [paymentName(index, lang), formatINR(row.amountMinor! / 100), publicText(row.bank), publicText(row.rail),
    publicText(row.time?.text), identity || sourceList(s, row, lang).join(', ')].filter(Boolean).join(' · ');
}

/** The host supplies the recipient and version they say they actually reported. Merely opening a draft does not qualify. */
export function buildAmendment(prior: MissionSnapshot, current: MissionSnapshot, recipient: Recipient, language: FilingLanguage = 'en') {
  if (prior.caseId !== current.caseId || prior.rev >= current.rev) return null;
  const old = selection(prior, recipient);
  if (old.ambiguous) return null;
  const target = { ...recipient, bank: old.bank };
  const next = selection(current, target);
  if (next.ambiguous) return null;
  const tr = translation(language);
  const changes: string[] = [];
  const remaining: string[] = [];
  const previous = new Map(old.debits.map((row, i) => [row.id, { row, i }]));
  const currentIds = new Set(next.debits.map(row => row.id));
  for (const [i, row] of old.debits.entries()) {
    if (!currentIds.has(row.id)) changes.push(tr('I withdraw the dispute for ', 'मैं इस भुगतान पर अपनी आपत्ति वापस लेता/लेती हूँ · ') + rowDetails(prior, row, i, language));
  }
  for (const [i, row] of next.debits.entries()) {
    const before = previous.get(row.id);
    const detail = rowDetails(current, row, i, language);
    if (!before) changes.push(tr('Please add ', 'कृपया जोड़ें · ') + detail);
    else {
      const oldDetail = rowDetails(prior, before.row, before.i, language);
      if (rowDetails(current, row, before.i, language) !== oldDetail) {
        changes.push(tr('Previously reported', 'पहले बताया गया') + ': ' + oldDetail + '\n' + tr('Correct details', 'सही विवरण') + ': ' + detail);
      } else remaining.push(detail);
    }
  }
  const oldPacket = buildPacket(prior, target, language);
  const newPacket = buildPacket(current, target, language);
  // Only compare facts that describe the incident. Withdrawing the final row never withdraws a complaint ID.
  const scalarKeys = ['bank', 'utr', 'time', 'amount', 'paymentApp', 'suspectUpi', 'suspectPhone', 'suspectAccount', 'incidentTime'];
  const comparable = (p: typeof oldPacket) => p.rows.filter(r => scalarKeys.includes(r.key));
  const oldRows = comparable(oldPacket);
  const newRows = comparable(newPacket);
  for (const key of new Set([...oldRows, ...newRows].map(r => r.key))) {
    const was = oldRows.find(r => r.key === key);
    const now = newRows.find(r => r.key === key);
    if (was?.value !== now?.value && (was?.value || now?.value)) {
      changes.push((now || was)!.label + ': ' + (was?.value || tr('Not provided', 'विवरण उपलब्ध नहीं')) + ' → ' + (now?.value || tr('Withdrawn', 'वापस लिया गया')));
    }
  }
  if (old.entireCase && next.entireCase) {
    const oldStory = prior.narrative.map(publicText).filter(Boolean).join(' ');
    const newStory = current.narrative.map(publicText).filter(Boolean).join(' ');
    if (oldStory !== newStory) changes.push(newStory ? tr('Updated account', 'संशोधित विवरण') + ': ' + newStory
      : tr('I withdraw my earlier description of how the payments happened.', 'मैं इन भुगतानों के बारे में दिया गया अपना पिछला विवरण वापस लेता/लेती हूँ।'));
  }
  if (oldPacket.moneyTrail !== newPacket.moneyTrail) changes.push(newPacket.moneyTrail
    || tr('I withdraw the earlier receiving-account leads for these payments.', 'मैं इन भुगतानों के प्राप्तकर्ता खाते के बारे में पहले दिए गए संकेत वापस लेता/लेती हूँ।'));
  if (!changes.length && old.totals.recoveredMinor === next.totals.recoveredMinor) return null;
  const dest = recipientName(target, language);
  const subject = tr('Correction to my complaint', 'मेरी शिकायत में सुधार') + ' · ' + dest;
  const total = (p: typeof oldPacket) => p.rows.find(r => r.key === 'gross' || r.key === 'amount')?.value || formatINR(0);
  const draft = [subject, tr('Version ', 'संस्करण ') + prior.rev + ' → ' + tr('Version ', 'संस्करण ') + current.rev,
    recipient.reference && tr('Complaint reference', 'शिकायत संदर्भ') + ': ' + publicText(recipient.reference),
    ...changes, remaining.length && tr('Still disputed', 'अभी भी विवादित') + ':\n' + remaining.join('\n'),
    tr('Previously disputed amount', 'पहले बताई गई विवादित राशि') + ': ' + total(oldPacket),
    tr('Corrected disputed amount', 'संशोधित विवादित राशि') + ': ' + total(newPacket),
    next.totals.recoveredMinor || old.totals.recoveredMinor ? tr('Confirmed recovered amount', 'वापस मिली पुष्ट राशि') + ': ' + formatINR(next.totals.recoveredMinor / 100)
      + '\n' + tr('Outstanding amount', 'शेष विवादित राशि') + ': ' + formatINR(next.totals.outstandingMinor / 100) : '',
    tr('Please update my complaint and acknowledge the correction.', 'कृपया मेरी शिकायत में यह सुधार दर्ज करें और पावती दें।')
  ].filter(Boolean).join('\n\n');
  return { subject, draft, rev: current.rev, priorRev: prior.rev, recipient: target };
}

const emailSkip = new Set(['gross', 'recovered', 'outstanding', 'reportedAt', 'alertTime', 'complaintReference', 'call1930Reference', 'portalReference', 'narrative']);

/** A formal complaint to the branch manager, built only from the reviewed case facts. English only; other languages keep the packet text. */
export function bankEmailLetter(s: MissionSnapshot, recipient: Recipient, packet: ReturnType<typeof buildPacket>, holder = '', account: string[] = [], now = new Date()) {
  const bank = packet.recipient.bank || recipient.bank || 'Bank';
  const rows = packet.rows.filter(r => r.value && !emailSkip.has(r.key));
  const find = (suffix: string) => packet.rows.find(r => r.key.endsWith(suffix) && r.value)?.value || '';
  const amount = find('.amount') || find('amount'), when = find('.time') || find('time'), ref = find('.reference') || find('utr');
  const rail = find('.rail');
  const story = s.narrative.map(publicText).filter(Boolean).join(' ');
  const masked = account.find(a => a.startsWith('Account number: '))?.slice(16) || '';
  const branch = account.find(a => a.startsWith('Branch: '))?.slice(8) || '';
  const ifsc = account.find(a => a.startsWith('IFSC: '))?.slice(6) || '';
  const portalRef = find('portalReference') || find('complaintReference'), helplineRef = find('call1930Reference');
  // RBI's zero-liability window: reported within three days of the debit (the circular counts working days; we only claim it when clearly inside).
  const d = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(when);
  const debitDay = d ? new Date(+d[3], +d[2] - 1, +d[1]) : null;
  const prompt = !!debitDay && +now - +debitDay >= 0 && +now - +debitDay <= 3 * 86400000;
  const subject = ['Complaint: unauthorised', rail, 'debit', amount && 'of ' + amount, when && 'on ' + when, masked && 'from A/c ' + masked,
    '- request to block, freeze and reverse'].filter(Boolean).join(' ').replace(/\s+/g, ' ');
  const text = [
    'To\nThe Branch Manager\n' + (branch || bank) + (ifsc ? ' (IFSC ' + ifsc + ')' : ''),
    'Subject: ' + subject,
    'Dear Sir/Madam,',
    'I' + (holder ? ', ' + holder + ',' : '') + ' hold ' + (masked ? 'account ' + masked : 'an account') + ' with ' + bank + (branch ? ' at your branch' : '') + '. I am writing to report an unauthorised '
      + (rail ? rail + ' ' : '') + 'debit' + (amount ? ' of ' + amount : '') + (when ? ' on ' + when : '') + ' that I did not authorise. I request urgent action on the points below.',
    account.length ? '1. Account details\n' + (holder ? '- Account holder: ' + holder + '\n' : '') + account.map(a => '- ' + a).join('\n') : '',
    (account.length ? '2' : '1') + '. Transaction details\n' + (rows.length ? rows.map(r => '- ' + r.label.replace(/^Payment \d+ · /, '') + ': ' + r.value).join('\n') : '- Not provided'),
    (account.length ? '3' : '2') + '. What happened, in my words\n' + (story || 'The money left my account without my authorisation. I am reporting it as suspected fraud.'),
    packet.moneyTrail && !/unverified|No confirmed|missing/i.test(packet.moneyTrail) ? 'Where the money went\n' + packet.moneyTrail : '',
    'I request you to:\n'
      + 'a) Immediately block further debits on the affected channel (UPI, debit card and internet banking as needed) and secure my account.\n'
      + 'b) Raise a dispute for this transaction' + (ref ? ' (reference ' + ref + ')' : '') + ' and ask the beneficiary bank to place a hold on the credited amount, so that it can be reversed.\n'
      + 'c) Under the RBI circular on limiting customer liability in unauthorised electronic banking transactions (DBR.No.Leg.BC.78/09.07.005/2017-18, 6 July 2017), '
      + (prompt ? 'I am reporting this within three days of the debit. Please credit the disputed amount to my account (shadow reversal) within 10 working days of this notice, as the circular requires.'
        : 'please confirm my liability for this transaction and when the disputed amount will be credited to my account.') + '\n'
      + 'd) Preserve the transaction logs and the beneficiary account details, and share them with the police on request.\n'
      + 'e) Acknowledge this complaint with a reference number and tell me the outcome in writing.',
    'I am also reporting this on the National Cyber Crime Reporting Portal (cybercrime.gov.in) and helpline 1930'
      + (portalRef || helplineRef ? ' (' + [portalRef && 'portal reference ' + portalRef, helplineRef && '1930 reference ' + helplineRef].filter(Boolean).join(', ') + ')' : '') + '. I can visit the branch with any documents you need.',
    'Yours faithfully,\n' + (holder || 'Account holder') + (masked ? '\nAccount ' + masked : '')
  ].filter(Boolean).join('\n\n');
  return { subject, text };
}
