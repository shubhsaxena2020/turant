import table from '../../data/helplines.json';
import { FIELD_ORDER, type FieldKey } from '../../lib/extract';
import { FIELD_LABEL } from '../../lib/case';
import { isDateOnly, portalDate, portalTime } from '../../lib/format';
import { build1930Script, displayValue } from '../../lib/outputs';
import type { Fields, Report } from '../../lib/report';

const labels = { ...FIELD_LABEL, time: 'Incident date and time', paymentApp: 'Payment app' };

/** Keep identifiers pasteable and use an absolute date, even if the draft is copied tomorrow. */
export function reportRows(fields: Fields) {
  return FIELD_ORDER.flatMap(key => {
    const field = fields[key];
    if (!field) return [];
    const raw = String(field.value);
    const value = key === 'time' ? [portalDate(raw), portalTime(raw)].filter(Boolean).join(' ')
      : key === 'utr' || key === 'suspectPhone' ? raw : displayValue(key, fields, 'en-IN');
    return value ? [{ key, label: key === 'time' && isDateOnly(raw) ? 'Incident date' : labels[key as FieldKey] || key, value }] : [];
  });
}

export function complaintDraft(report: Report) {
  const rows = reportRows(report.fields);
  const details = rows.map(r => r.label + ': ' + r.value);
  const text = ['I would like to report a suspected online payment fraud.', ...details,
    'Please investigate the transaction and give me an acknowledgement number.'].join('\n');
  return { rows, text, url: 'https://cybercrime.gov.in' };
}

export function disputeDraft(report: Report) {
  const bank = String(report.fields.bank?.value || 'my bank');
  const subject = 'Dispute of a suspected fraudulent transaction';
  const text = ['To the disputes team at ' + bank + ',', '',
    'Please investigate this transaction, raise a dispute, and let me know whether a reversal or chargeback is possible.',
    ...reportRows(report.fields).map(r => r.label + ': ' + r.value), '',
    'Please confirm receipt and provide a dispute reference.'].join('\n');
  return { subject, text, url: draftMailUrl(subject, text) };
}

/** The directory has no verified dispute inboxes. The person fills in To in their mail app. */
export function draftMailUrl(subject: string, text: string) {
  return 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
}

export function callDraft(report: Report) {
  return { url: 'tel:1930', text: build1930Script(report, 'en-IN').join(' ') };
}

export function directoryEntry(bank = '') {
  const normalize = (s: string) => s.trim().toLowerCase().replace(/\s*\([^)]*\)$/, '');
  // Exact aliases only. A similar name may belong to a different bank.
  const aliases: Record<string, string> = {
    sbi: 'State Bank of India', hdfc: 'HDFC Bank', icici: 'ICICI Bank', axis: 'Axis Bank',
    kotak: 'Kotak Mahindra Bank', pnb: 'Punjab National Bank', bob: 'Bank of Baroda',
    canara: 'Canara Bank', idfc: 'IDFC FIRST Bank', 'union bank': 'Union Bank of India',
  };
  const name = normalize(bank);
  return table.entries.find(e => normalize(e.name) === normalize(Object.prototype.hasOwnProperty.call(aliases, name) ? aliases[name] : name));
}

export function blockChecklist(bank = '') {
  const entry = directoryEntry(bank);
  const label = entry?.name || bank || 'your bank';
  return {
    bank: label,
    contact: entry ? {
      numbers: entry.fraud.length ? entry.fraud : entry.care,
      purpose: entry.fraud.length ? entry.fraudLabel : 'customer care',
      url: entry.url, checked: table.checked,
    } : null,
    steps: [
      'Use the official app or ask ' + label + ' to disable UPI payments.',
      'Ask to block the affected debit or credit card.',
      'Ask to suspend net banking and request a reference for the blocks.',
    ],
  };
}

export function calendarReminder(caseId: string, now = new Date()) {
  const due = new Date(now);
  due.setDate(due.getDate() + 3);
  due.setHours(10, 0, 0, 0);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const uid = caseId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Turant//Case reminder//EN', 'BEGIN:VEVENT',
    'UID:' + uid + '-' + stamp(due) + '@turant.local', 'DTSTAMP:' + stamp(now), 'DTSTART:' + stamp(due),
    'DTEND:' + stamp(new Date(due.getTime() + 15 * 60_000)), 'SUMMARY:Check complaint status',
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Check complaint status',
    'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  return { due, text };
}

export const familyMessage = 'I am preparing a report about a suspected online payment fraud. Could you check in with me and help me follow up?';
