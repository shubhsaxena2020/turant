import { BANKS, foldDigits } from './extract';
import { readEvidenceCsv } from './evidenceCsv';
import { emptyLedger, type Evidence, type MissionLedger, type Transaction } from './mission';
import { missionTotals } from './missionLedger';

export interface EvidenceInput {
  text: string;
  kind?: 'text' | 'csv' | 'manual';
  /** A stable ID for a particular original, if supplied by the caller. */
  id?: string;
  label?: string;
  capturedAt?: string;
}

const DEBIT = /\b(?:debit(?:ed)?|paid|sent|withdrawn|spent|transferred|dr)\b|डेबिट|भुगतान|निकाले|कटे/i;
const CREDIT = /\b(?:credit(?:ed)?|received|refunded|deposited|cr)\b|क्रेडिट|जमा/i;
const INCIDENTAL = /\b(?:bal(?:ance)?|limit|charges?|fee[s]?|cashback|reward[s]?)\b|शेष/gi;
const SECRET = /\b(?:otp|pin|cvv|password|passcode|one[\s-]*time(?:\s+password|\s+code)?)\b|ओटीपी|पिन/i;
const FAILED = /\b(?:failed|declined|unsuccessful|cancelled|canceled|not\s+(?:been\s+|yet\s+)?(?:debited|credited|paid|sent|completed)|wasn't debited)\b|असफल/i;
const PENDING = /\b(?:pending|processing|initiat(?:ed|ion)|will be|would be|to be|scheduled|request(?:ed)?|attempt(?:ed)?|if (?:debited|credited)|authorize|authorise|approval required)\b|लंबित/i;
const FOREIGN_UNITS = 'USD|EUR|GBP|AED|JPY|KWD|BHD|OMR|CAD|AUD|SGD|CHF|CNY|SAR|QAR|KRW';
const UNIT = '(?:₹|INR|Rs\\.?|rupees?|' + FOREIGN_UNITS + '|\\$|€|£|रुपये|रुपए)';
const AMOUNT = '[0-9]+(?:,[0-9]+)*(?:\\.[0-9]+)?';
const REF_LABEL = '(?:UPI\\s*(?:ref(?:erence)?(?:\\s*(?:no\\.?|number))?)|UTR|RRN|(?:app|transaction|txn)\\s*ID|यूटीआर)';
const REF = new RegExp('(?:^|[^\\w])(' + REF_LABEL + ')(?:\\s+(?:no\\.?|number))?\\s*[:#.=\\-]?\\s*([A-Za-z0-9][\\w-]{2,39})(?![\\w-])', 'i');
const ACCOUNT = /(?:\ba\/c|\bacct|\baccount)(?:\s+(?:no\.?|ending(?:\s+in)?))?\s*[:#.-]?\s*(?:[x*•-]+\s*)?(\d{4,18})(?!\d)/i;
const CARD_TAIL = /\bcard(?:\s+no\.?)?\s*(?:ending(?:\s+(?:in|with))?\s*|[x*•-]+\s*)(\d{4})\b/i;
const DATE = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[-/]\d{1,2}[-/](?:\d{4}|\d{2})|\d{1,2}[- /](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:[- /](?:\d{4}|\d{2})\b(?!:))?)\b/i;
const CLOCK = /\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:\s*[ap]m)?(?:\s*(?:IST|UTC|GMT|Z|[+-]\d{2}:\d{2}))?(?!\d)/i;
const RAIL = /\b(?:UPI|IMPS|NEFT|RTGS|ATM|card)\b|यूपीआई/i;
const KNOWN_BANKS = BANKS.map(bank => {
  // Match literal bank names in a receipt. Voice approximations can misidentify the bank.
  const terms = [bank.name.replace(/ \(.*/, ''), bank.keys[0], ...bank.keys.filter(key => /[^\x00-\x7F]/.test(key))];
  const pattern = new RegExp('(?:^|[^\\p{L}\\p{N}@])(' + terms.sort((a, b) => b.length - a.length).join('|') + ')(?=$|[^\\p{L}\\p{N}])', 'iu');
  return { bank: bank.keys[0] === 'sbi' ? 'SBI' : bank.name, pattern };
});

function knownBank(value: string) {
  const matches = KNOWN_BANKS.flatMap(({ bank, pattern }) => {
    const m = pattern.exec(value);
    return m ? [{ value: bank, token: m[1], at: m.index }] : [];
  }).sort((a, b) => a.at - b.at || b.token.length - a.token.length);
  return matches[0] ?? null;
}

function currencyCode(unit: string): string {
  if (unit === '$') return 'USD';
  if (unit === '€') return 'EUR';
  if (unit === '£') return 'GBP';
  if (new RegExp('^(?:' + FOREIGN_UNITS + ')$', 'i').test(unit)) return unit.toUpperCase();
  return 'INR';
}

export function currencyDigits(currency: string | null): number {
  return !currency || currency === 'INR' || !/^[A-Z]{3}$/i.test(currency) ? 2 : new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Never round evidence or convert a foreign currency into INR. */
function minorUnits(amount: string, digits = 2): number | null {
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d+)?$/.test(amount)) return null;
  const [rupees, fraction = ''] = amount.replace(/,/g, '').split('.');
  if (fraction.length > digits) return null;
  const minor = Number(rupees + fraction.padEnd(digits, '0'));
  return minor > 0 && Number.isSafeInteger(minor) ? minor : null;
}

function parseMoney(value: string, allowBare = false, declaredCurrency?: string) {
  const prefix = new RegExp('(?:^|[^\\w.,+\\-])(' + UNIT + ')\\s*(' + AMOUNT + ')(?![\\w,]|\\.\\d)', 'i');
  const suffix = new RegExp('(?:^|[^\\w.,+\\-])(' + AMOUNT + ')\\s*(' + UNIT + ')(?!\\w)', 'i');
  const p = prefix.exec(value);
  const s = p ? null : suffix.exec(value);
  const bare = allowBare && !p && !s && new RegExp('^' + AMOUNT + '$').test(value);
  if (!p && !s && !bare) return null;
  const amount = p?.[2] ?? s?.[1] ?? value;
  const unit = p?.[1] ?? s?.[2] ?? '';
  const currency = unit ? currencyCode(unit) : declaredCurrency || null;
  const minor = minorUnits(amount, currencyDigits(currency));
  if (minor === null) return null;
  return { minor, currency, token: (p?.[0] ?? s?.[0] ?? value).replace(/^[^\w₹€£$र\d]+/, '').trim() };
}

function transactionMoney(text: string) {
  const amounts = [];
  const tokens = new RegExp('(?:^|[^\\w.,+\\-])(' + UNIT + '\\s*' + AMOUNT + '|' + AMOUNT + '\\s*' + UNIT + ')(?![\\w]|,\\d|\\.\\d)', 'gi');
  // A balance, fee, limit or reward can occur on either side of a debit.
  // Consider each amount's own field role before selecting a payment value.
  let cursor = 0;
  for (const clause of text.replace(/\n(?=\s*(?:₹|Rs\.?|INR|\d))/gi, ' ').split(/([;!\n]|\.(?=\s+(?:[A-Z₹]|$)))/)) {
    const base = cursor;
    cursor += clause.length;
    for (const match of clause.matchAll(tokens)) {
      const before = clause.slice(0, match.index);
      const incidental = [...before.matchAll(INCIDENTAL)].pop()?.index ?? -1;
      const direction = [...before.matchAll(new RegExp(DEBIT.source + '|' + CREDIT.source, 'gi'))].pop()?.index ?? -1;
      if (incidental >= 0 && incidental >= direction) continue;
      // A bare amount in an unrelated sentence does not acquire a transaction
      // role merely because the same alert mentions a debit in another sentence.
      if (!DEBIT.test(clause) && !CREDIT.test(clause) && !/^\s*(?:amount|amt)\b/i.test(clause)) continue;
      const money = parseMoney(match[1]);
      amounts.push(money && { ...money, at: base + (match.index ?? 0) + match[0].indexOf(match[1]) });
    }
  }
  return amounts.length === 1 ? amounts[0] : null;
}

function validRef(label: string, value: string): boolean {
  if (/^(?:UTR|RRN|यूटीआर)$/i.test(label)) return /^(?:\d{12}|[A-Z]{4}[A-Z0-9]{12,18})$/i.test(value) && (/\d/.test(value));
  return /^[A-Za-z0-9][A-Za-z0-9-]{3,39}$/.test(value) && /\d/.test(value);
}

function rowFromSource(source: Evidence): Transaction {
  return { id: 'row-' + source.id, sourceIds: [source.id], origins: [], amountMinor: null, currency: null,
    bank: null, rail: null, direction: 'unknown', status: 'unknown', time: null, reference: null, decision: 'pending' };
}

/** Only extracted, allowlisted tokens enter excerpts. Raw messages, free-text
 * CSV columns and full account numbers never enter a ledger or callback. */
function observe(row: Transaction, source: Evidence, field: string, token: string, location = source.location, original?: string, offset?: number) {
  if (original) {
    const folded = foldDigits(original);
    const indexOf = (s: string) => folded.toLowerCase().indexOf(s.toLowerCase());
    let start = offset ?? indexOf(token);
    let length = token.length;
    // Colons and other punctuation often separate the label from its value.
    const tail = token.split(' ').pop() ?? '';
    if (start < 0 && field === 'reference' && indexOf(tail) >= 0) {
      start = indexOf(tail); length = tail.length;
      token = token.slice(0, -length) + original.slice(start, start + length);
    } else if (start >= 0) token = original.slice(start, start + length);
    if (start >= 0 && source.kind !== 'csv') {
      const prior = original.slice(0, start).split('\n');
      const line = Number(source.location.match(/\d+/)?.[0] ?? 1) + prior.length - 1;
      const column = prior[prior.length - 1].length + 1;
      location = 'line ' + line + ', characters ' + column + '–' + (column + length - 1);
    }
  }
  row.origins.push({ field, sourceId: source.id, location, status: 'observed' });
  const parts = source.excerpt ? source.excerpt.split(' · ') : [];
  if (!parts.includes(token)) source.excerpt = [...parts, token].join(' · ');
}

function readDetails(row: Transaction, source: Evidence, value: string, location: string, fields: string[], original?: string) {
  const note = (field: string, token: string) => observe(row, source, field, token, location, original);
  const receiving = /\b(?:beneficiary|payee|recipient)\s+bank\s*[:=]\s*([^;,\n]+)/i.exec(value);
  if (row.direction === 'debit' && fields.includes('payee')) {
    const upi = /\b(?:to|payee(?:\s+(?:upi|vpa|upi id))?|beneficiary\s+(?:upi id|vpa))\s*[:=]?\s*([a-z0-9][\w.-]{1,63}@[a-z][a-z0-9]{1,31})(?![\w@.-])/i.exec(value);
    if (upi) { source.payeeUpi = upi[1].toLowerCase(); note('payeeUpi', upi[1]); }
    const bank = receiving && knownBank(receiving[1]);
    if (bank && bank.at === 0) { source.beneficiaryBank = bank.value; note('beneficiaryBank', bank.token); }
  }
  if (fields.includes('bank')) {
    const bank = knownBank((receiving ? value.slice(0, receiving.index) : value).replace(/[\w.-]+@[\w.-]+/g, ' '));
    if (bank) { row.bank = bank.value; note('bank', bank.token); }
  }
  if (fields.includes('rail')) {
    const rail = RAIL.exec(value)?.[0];
    if (rail) { row.rail = rail === 'यूपीआई' ? 'UPI' : rail.toUpperCase(); note('rail', rail); }
  }
  if (fields.includes('time')) {
    const date = DATE.exec(value)?.[0];
    const clock = CLOCK.exec(value)?.[0];
    if (date || clock) {
      const text = [date, clock].filter(Boolean).join(' ');
      row.time = { text, precision: clock ? (/^\d{1,2}:\d{2}:\d{2}/.test(clock) ? 'second' : 'minute') : 'date' };
      if (date) note('time', date);
      if (clock) note('time', clock);
    }
  }
  if (fields.includes('account')) {
    const account = ACCOUNT.exec(value);
    if (account) note('account', 'A/c •' + account[1].slice(-4));
    const card = CARD_TAIL.exec(value);
    if (card) note('card', 'Card •' + card[1]);
  }
  if (fields.includes('reference')) {
    // A bank's complaint reference is an outcome and never a payment identifier.
    const cleaned = value.replace(/\b(?:complaint|dispute|ticket|acknowledg(?:e)?ment|service request)\s+(?:UTR|RRN|UPI\s*Ref|(?:app|transaction|txn)\s*ID)\s*[:#-]?\s*[\w-]+/gi, '');
    const ref = REF.exec(cleaned);
    if (ref && validRef(ref[1], ref[2])) {
      row.reference = { label: ref[1], value: ref[2] };
      note('reference', ref[1] + ' ' + ref[2]);
    }
  }
}

const details = ['bank', 'rail', 'time', 'account', 'reference'];

function alertRow(value: string, source: Evidence, issues: string[]): Transaction | null {
  // Mask the credential-bearing clause before inspecting any possible fields.
  const safe = foldDigits(value).split(/([;!\n]|\.(?=\s+[A-Z₹]))/).map(part => SECRET.test(part) ? ' '.repeat(part.length) : part).join('');
  const txnParts = safe.replace(/\b(?:credit|debit)\s+card\b/gi, part => ' '.repeat(part.length - 4) + 'card');
  const debit = DEBIT.exec(txnParts);
  const credit = CREDIT.exec(txnParts);
  if (!debit && !credit) return null;
  if (debit && credit) { issues.push(source.location + ' mentions both a debit and a credit. Paste each separately.'); return null; }
  const row = rowFromSource(source);
  const direction = (debit ?? credit)!;
  row.direction = debit ? 'debit' : 'credit';
  const note = (field: string, token: string, offset?: number) => observe(row, source, field, token, source.location, value, offset);
  note('direction', direction[0]);
  const failed = FAILED.exec(txnParts), pending = PENDING.exec(txnParts);
  if (failed) row.status = 'failed';
  else if (pending) row.status = 'pending';
  else row.status = 'posted';
  note('status', failed?.[0] ?? pending?.[0] ?? direction[0]);
  const amount = transactionMoney(txnParts);
  if (amount) {
    row.amountMinor = amount.minor;
    row.currency = amount.currency;
    note('amountMinor', amount.token, amount.at);
    note('currency', amount.token, amount.at);
  }
  readDetails(row, source, safe, source.location, [...details, 'payee'], value);
  if (row.direction === 'credit' || row.status === 'failed') row.decision = 'excluded';
  return row;
}

const HEADERS: Record<string, string[]> = {
  debit: ['debit', 'debit amount', 'debit amt', 'withdrawal', 'withdrawals', 'withdrawal amount', 'withdrawal amt'],
  credit: ['credit', 'credit amount', 'credit amt', 'deposit', 'deposits', 'deposit amount', 'deposit amt'],
  bank: ['bank', 'bank name'], time: ['date', 'date time', 'transaction date', 'txn date', 'timestamp'],
  payeeUpi: ['payee upi id', 'payee vpa', 'beneficiary upi id', 'beneficiary vpa'],
  beneficiaryBank: ['beneficiary bank', 'payee bank', 'recipient bank'],
  rail: ['rail', 'channel', 'payment mode', 'mode'], account: ['account', 'account number', 'a/c'],
  reference: ['utr', 'rrn', 'upi ref', 'upi reference', 'app id', 'transaction id', 'txn id'],
  status: ['status', 'transaction status'], currency: ['currency', 'ccy'],
};

function parseCsv(text: string, makeSource: (location: string, original: string) => Evidence, out: MissionLedger) {
  const csv = readEvidenceCsv(text);
  if (csv.problem) { out.issues.push(csv.problem); return; }
  const columns = csv.headers.map(h => h.toLowerCase().replace(/[()_.-]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\s+(?:inr|rs|₹)$/, ''));
  const index = (field: string) => columns.findIndex(col => HEADERS[field].includes(col));
  const debit = index('debit');
  const credit = index('credit');
  if (debit < 0 || credit < 0 || ['debit', 'credit', 'currency', 'bank', 'status'].some(f => columns.filter(c => HEADERS[f].includes(c)).length > 1)) {
    out.issues.push('Use one Debit column and one Credit column, or paste individual payment alerts. A single Amount or Balance column cannot identify a debit.');
    return;
  }
  for (const { line, cells } of csv.records) {
    const source = makeSource('line ' + line, JSON.stringify([csv.headers, cells]));
    const cell = (i: number) => foldDigits(cells[i] ?? '');
    const active = [debit, credit].filter(i => !/^(?:|-|0+(?:\.0+)?)$/.test(cell(i)));
    if (!active.length) continue;
    if (active.length !== 1) { out.issues.push(source.location + ' has both debit and credit values. Review it separately.'); continue; }
    const amountCol = active[0];
    const value = cell(amountCol);
    const cc = cell(index('currency')).toUpperCase();
    const amount = new RegExp('^(?:' + UNIT + '\\s*)?' + AMOUNT + '(?:\\s*' + UNIT + ')?$', 'i').test(value) ? parseMoney(value, true, /^[A-Z]{3}$/.test(cc) ? cc : undefined) : null;
    const row = rowFromSource(source);
    row.direction = amountCol === debit ? 'debit' : 'credit';
    const at = (i: number) => source.location + ', column ' + (i + 1);
    observe(row, source, 'direction', csv.headers[amountCol], at(amountCol));
    if (amount) {
      row.amountMinor = amount.minor;
      observe(row, source, 'amountMinor', amount.token, at(amountCol), cells[amountCol]);
      row.currency = cc ? (/^[A-Z]{3}$/.test(cc) && (!amount.currency || cc === amount.currency) ? cc : null) : amount.currency ?? 'INR';
      if (row.currency) observe(row, source, 'currency', row.currency, cc ? at(index('currency')) : at(amountCol));
    }
    const status = cell(index('status'));
    if (/^(failed|declined|cancelled|unsuccessful)$/i.test(status)) row.status = 'failed';
    else if (/^(pending|processing|initiated)$/i.test(status)) row.status = 'pending';
    else if (!status || /^(posted|successful|success|completed|settled)$/i.test(status)) row.status = 'posted';
    if (row.status !== 'unknown') observe(row, source, 'status', status || csv.headers[amountCol], status ? at(index('status')) : at(amountCol));
    for (const field of details) {
      const i = index(field);
      if (i < 0 || !cells[i] || SECRET.test(cells[i])) continue;
      let token = cell(i);
      if (field === 'reference') token = csv.headers[i] + ' ' + token;
      if (field === 'account') token = 'A/c ' + token;
      readDetails(row, source, token, at(i), [field], cells[i]);
    }
    for (const field of ['payeeUpi', 'beneficiaryBank']) {
      const i = index(field);
      if (i < 0 || columns.filter(c => HEADERS[field].includes(c)).length !== 1 || !cells[i] || SECRET.test(cells[i])) continue;
      const label = field === 'payeeUpi' ? 'Payee VPA: ' : 'Beneficiary bank: ';
      readDetails(row, source, label + cell(i), at(i), ['payee'], cells[i]);
    }
    if (row.direction === 'credit' || row.status === 'failed') row.decision = 'excluded';
    out.evidence.push(source);
    out.transactions.push(row);
  }
}

// Content-derived local identity keeps retry/reload idempotent. This is not
// an authenticity check. Identical lines within one source retain their line IDs.
export function sourceKey(text: string): string {
  let a = 2166136261, b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
}

/** Parse one original locally. Observations stay pending until the person
 * reviews the rows. Parsing never mutates the current case. */
export function parseEvidence(input: EvidenceInput | string): MissionLedger {
  const source = typeof input === 'string' ? { text: input } : input;
  const text = source.text.replace(/\r\n?/g, '\n').trimEnd();
  const out = emptyLedger();
  if (!text.trim() || text.length > 64000) {
    out.issues.push('Paste up to 64,000 characters of payment alerts or labelled CSV.');
    return out;
  }
  const kind = source.kind ?? (text.split('\n', 1)[0].includes(',') && /(?:^|,)\s*(?:debit|credit|amount|date|balance|description)\b/i.test(text.split('\n', 1)[0]) ? 'csv' : 'text');
  const capturedAt = source.capturedAt ?? new Date().toISOString();
  const label = source.label && !SECRET.test(source.label) && !/[@:/\\]|\d{5}/.test(source.label)
    ? source.label.slice(0, 80) : ({ text: 'Pasted alert', csv: 'Pasted statement', manual: 'Manual entry' }[kind]);
  const occurrences = new Map<string, number>();
  const makeSource = (location: string, original: string): Evidence => {
    const key = sourceKey(original.trim());
    const occurrence = (occurrences.get(key) ?? 0) + 1;
    occurrences.set(key, occurrence);
    const id = source.id ? source.id + '-' + location.replace(/ /g, '-') : kind + '-' + key + '-' + occurrence;
    return { id, kind, label, location, capturedAt, excerpt: '' };
  };
  if (kind === 'csv') parseCsv(text, makeSource, out);
  else {
    let lines: string[] = [];
    let start = 0;
    const flush = () => {
      if (!lines.length) return;
      const original = lines.join('\n');
      const item = makeSource(lines.length === 1 ? 'line ' + start : 'lines ' + start + '–' + (start + lines.length - 1), original);
      const row = alertRow(original, item, out.issues);
      if (row) { out.evidence.push(item); out.transactions.push(row); }
      lines = [];
    };
    for (const [i, line] of text.split('\n').entries()) {
      if (!line.trim()) { flush(); continue; }
      if ((DEBIT.test(line) || CREDIT.test(line)) && lines.some(l => DEBIT.test(l) || CREDIT.test(l))) flush();
      if (!lines.length) start = i + 1;
      lines.push(line);
    }
    flush();
  }
  if (!out.transactions.length && !out.issues.length) out.issues.push('No labelled payment found. Paste a debit or credit alert, or enter a payment manually.');
  return reconcileEvidence(emptyLedger(), out);
}

/** A labelled UTR copied from the transaction details can supplement an existing debit. */
export function parseDebitProof(text: string): MissionLedger {
  const parsed = parseEvidence(text);
  if (parsed.transactions.length || !/^\s*(?:UTR|यूटीआर)(?:\s+(?:no\.?|number))?\s*[:#-]?\s*\d{12}\s*\.?\s*$/i.test(foldDigits(text))) return parsed;
  const source: Evidence = { id: 'utr-' + sourceKey(text.trim()), kind: 'text', label: 'Transaction reference supplied by you',
    location: 'Copied reference', capturedAt: new Date().toISOString(), excerpt: '' };
  const row = rowFromSource(source);
  readDetails(row, source, foldDigits(text), source.location, ['reference'], text);
  return { ...emptyLedger(), evidence: [source], transactions: [row] };
}

function referenceKey(row: Transaction): string | null {
  if (!row.reference) return null;
  const label = row.reference.label.toLowerCase().replace(/\s+/g, ' ').trim();
  // App transaction IDs can be local to an app. Without its namespace,
  // keep the rows separate. A numeric value alone cannot identify its type.
  if (!/^(utr|यूटीआर|rrn|upi\s*ref(?:erence)?(?:\s*(?:no\.?|number))?)$/.test(label)) return null;
  const type = label === 'यूटीआर' ? 'utr' : label.startsWith('upi') ? 'upi-ref' : label;
  return type + '/' + row.reference.value;
}

function compatibleAccounts(a: Transaction, b: Transaction, sources: Map<string, Evidence>): boolean {
  if (a.bank && b.bank && a.bank.toLowerCase() !== b.bank.toLowerCase()) return false;
  return [/A\/c •\d{4}/g, /Card •\d{4}/g].every(pattern => {
    const tails = (r: Transaction) => r.sourceIds.flatMap(id => sources.get(id)?.excerpt.match(pattern) ?? []);
    const left = tails(a), right = tails(b);
    return !left.length || !right.length || left.every(tail => right.includes(tail));
  });
}

/** Add each source once and retain existing row IDs/decisions on corroboration.
 * Conflicting observations remain visible as separate, unsettled rows. */
export function reconcileEvidence(current: MissionLedger, incoming: MissionLedger): MissionLedger {
  const sources = new Map(current.evidence.map(source => [source.id, source]));
  const fresh = new Set<string>();
  for (const item of incoming.evidence) {
    if (!sources.has(item.id)) { sources.set(item.id, item); fresh.add(item.id); }
  }
  const rows = [...current.transactions];
  for (const row of incoming.transactions) {
    if (!row.sourceIds.some(id => fresh.has(id))) continue;
    const key = referenceKey(row);
    const peers = key ? rows.filter(prior => referenceKey(prior) === key && prior.direction === row.direction && compatibleAccounts(prior, row, sources)) : [];
    const matches = peers.filter(prior => prior.amountMinor !== null && prior.amountMinor === row.amountMinor
      && prior.currency !== null && prior.currency === row.currency && prior.status === row.status
      && (!prior.rail || !row.rail || prior.rail === row.rail));
    if (matches.length === 1) {
      const match = matches[0];
      const newIds = row.sourceIds.filter(id => !match.sourceIds.includes(id));
      rows[rows.indexOf(match)] = { ...match, sourceIds: [...match.sourceIds, ...newIds],
        origins: [...match.origins, ...row.origins.filter(o => newIds.includes(o.sourceId))],
        bank: match.bank ?? row.bank, time: match.time ?? row.time, rail: match.rail ?? row.rail };
    } else if (peers.length) {
      const contested = (r: Transaction): Transaction => ({ ...r, decision: 'pending', linkedDebitId: undefined,
        origins: r.origins.map(o => ['amountMinor', 'currency', 'status', 'rail'].includes(o.field) ? { ...o, status: 'contested' } : o) });
      for (const peer of peers) rows[rows.indexOf(peer)] = contested(peer);
      rows.push(contested(row));
    } else rows.push(row);
  }
  return { ...current, evidence: [...sources.values()], transactions: rows,
    issues: [...new Set([...current.issues, ...incoming.issues])] };
}

export function canDispute(row: Transaction): boolean {
  return row.direction === 'debit' && row.status === 'posted' && row.currency === 'INR' && row.amountMinor !== null && row.amountMinor > 0;
}

function hasConflict(row: Transaction, ledger: MissionLedger): boolean {
  if (!row.origins.some(o => o.status === 'contested')) return false;
  const sources = new Map(ledger.evidence.map(s => [s.id, s]));
  return ledger.transactions.some(other => other.id !== row.id && referenceKey(other) === referenceKey(row)
    && other.direction === row.direction && compatibleAccounts(row, other, sources)
    && other.decision !== 'excluded' && other.decision !== 'legitimate');
}

/** Recovery is allocated against one specific debit and can't exceed its
 * remaining disputed amount. Excluding that debit removes the link. */
export function recoveryChoices(ledger: MissionLedger, credit: Transaction): Transaction[] {
  if (credit.direction !== 'credit' || credit.currency !== 'INR' || credit.status !== 'posted' || !credit.amountMinor || hasConflict(credit, ledger)) return [];
  return ledger.transactions.filter(debit => {
    if (!canDispute(debit) || debit.decision !== 'disputed' || hasConflict(debit, ledger)) return false;
    const allocated = ledger.transactions.filter(row => row.id !== credit.id && row.direction === 'credit' && row.decision === 'recovered' && row.linkedDebitId === debit.id)
      .reduce((sum, row) => sum + (row.amountMinor ?? 0), 0);
    return (debit.amountMinor ?? 0) - allocated >= credit.amountMinor!;
  });
}

export function reviewEvidence(ledger: MissionLedger, id: string, decision: Transaction['decision'], linkedDebitId?: string): MissionLedger {
  const row = ledger.transactions.find(r => r.id === id);
  if (!row || (decision === 'disputed' && (!canDispute(row) || hasConflict(row, ledger)))) return ledger;
  if (decision === 'recovered' && !recoveryChoices(ledger, row).some(r => r.id === linkedDebitId)) return ledger;
  const transactions = ledger.transactions.map(r => {
    if (r.id === id) return { ...r, decision, linkedDebitId: decision === 'recovered' ? linkedDebitId : undefined,
      origins: r.origins.map(o => (decision === 'disputed' || decision === 'recovered') && o.status === 'contested' ? { ...o, status: 'user-confirmed' as const } : o) };
    if (r.linkedDebitId === id && decision !== 'disputed') return { ...r, decision: 'excluded' as const, linkedDebitId: undefined };
    return r;
  });
  return { ...ledger, transactions };
}

export const REFERENCE_LABELS = ['UTR', 'RRN', 'UPI Ref', 'Transaction ID', 'App ID'] as const;

export function enterPayment(fields: { amount: string; direction: 'debit' | 'credit'; bank: string; referenceLabel: string; reference: string }, id: string, now = new Date()): MissionLedger {
  const result = emptyLedger();
  const amount = minorUnits(foldDigits(fields.amount.trim()));
  const bank = fields.bank.trim();
  const value = foldDigits(fields.reference.trim());
  if (!amount) result.issues.push('Enter a positive amount in rupees with up to two decimal places.');
  if (bank && (!/^[\p{L}\p{M} .()'-]{1,70}$/u.test(bank) || SECRET.test(bank))) result.issues.push('Use the bank name only, or leave it empty.');
  if (value && (!REFERENCE_LABELS.some(label => label === fields.referenceLabel) || !validRef(fields.referenceLabel, value))) result.issues.push('Check the reference and its label, or leave it empty.');
  if (result.issues.length) return result;
  const source: Evidence = { id, kind: 'manual', label: 'Entered by you', location: 'Payment form', capturedAt: now.toISOString(), excerpt: '' };
  const row = rowFromSource(source);
  row.direction = fields.direction;
  row.amountMinor = amount;
  row.currency = 'INR';
  row.bank = bank ? knownBank(bank)?.value ?? bank : null;
  row.status = 'posted';
  row.decision = row.direction === 'credit' ? 'excluded' : 'pending';
  if (value) row.reference = { label: fields.referenceLabel, value };
  for (const [field, token] of Object.entries({ amountMinor: fields.amount.trim(), currency: 'INR', direction: fields.direction, bank, status: 'posted',
    reference: value ? fields.referenceLabel + ' ' + fields.reference.trim() : '' })) {
    if (token) observe(row, source, field, token, field + ' field');
  }
  row.origins = row.origins.map(o => ({ ...o, status: 'user-confirmed' }));
  result.evidence.push(source);
  result.transactions.push(row);
  return result;
}

export function correctEvidenceReference(ledger: MissionLedger, rowId: string, label: string, input: string, now = new Date()): MissionLedger | null {
  const row = ledger.transactions.find(r => r.id === rowId);
  const value = foldDigits(input.trim());
  if (!row || !REFERENCE_LABELS.some(item => item === label) || !validRef(label, value)) return null;
  if (row.reference?.label === label && row.reference.value === value) return ledger;
  const corrected = { ...row, reference: { label, value } };
  const key = referenceKey(corrected);
  // A correction that would identify another existing payment needs a fresh
  // review. Never silently retarget one of the two rows or double-count it.
  if (key && ledger.transactions.some(other => other.id !== row.id && other.direction === row.direction && referenceKey(other) === key)) return null;
  const source: Evidence = { id: row.id + '-edit-' + now.getTime(), kind: 'manual', capturedAt: now.toISOString(),
    label: 'Reference entered by you', location: 'Reference field', excerpt: label + ' ' + value };
  const origins = row.origins.map(o => o.field === 'reference' ? { ...o, status: 'contested' as const } : o);
  origins.push({ field: 'reference', sourceId: source.id, location: source.location, status: 'user-confirmed' });
  return { ...ledger, evidence: [...ledger.evidence, source],
    transactions: ledger.transactions.map(r => r.id === row.id ? { ...corrected, sourceIds: [...r.sourceIds, source.id], origins } : r) };
}

export function evidenceTotals(ledger: MissionLedger) {
  return missionTotals(ledger.transactions);
}

export function evidenceQuestions(ledger: MissionLedger): string[] {
  const questions: string[] = [];
  for (const [index, row] of ledger.transactions.entries()) {
    const label = 'Payment ' + (index + 1);
    if (row.decision === 'excluded' || row.decision === 'legitimate' || row.decision === 'recovered') continue;
    if (hasConflict(row, ledger)) { questions.push(label + ' has conflicting records for the same reference. Exclude the incorrect record before choosing one.'); continue; }
    if (row.amountMinor === null) { questions.push(label + ' needs a readable transaction amount.'); continue; }
    if (row.currency !== 'INR') { questions.push(label + ' needs currency review. Only INR payments count toward this total.'); continue; }
    if (row.status !== 'posted') { questions.push(label + ' needs a posted payment record.'); continue; }
    if (row.direction !== 'debit') continue;
    const possible = ledger.transactions.slice(0, index).findIndex(prior => prior.direction === 'debit' && prior.status === row.status
      && prior.currency === row.currency && prior.amountMinor === row.amountMinor && (!referenceKey(prior) || !referenceKey(row))
      && (!prior.bank || !row.bank || prior.bank === row.bank)
      && prior.decision === 'pending' && row.decision === 'pending');
    if (possible >= 0) questions.push(label + ' has the same amount as payment ' + (possible + 1) + '. Check whether these were separate payments.');
    if (row.decision === 'pending') questions.push('Do you dispute payment ' + (index + 1) + '?');
    if (!row.reference) questions.push(label + ' has no transaction reference. You can continue without it.');
  }
  return [...new Set([...questions, ...ledger.issues])];
}
