import { describe, expect, it } from 'vitest';
import { newReport } from '../../lib/report';
import { parseProposals } from '../../lib/actionProposals';
import { buildBankMessage, buildComplaintText, whatsappLink } from '../../lib/outputs';
import { blockChecklist, calendarReminder, callDraft, complaintDraft, disputeDraft, familyMessage } from './builders';
import { proposedFields } from './useActionCards';

const now = new Date(2026, 11, 12, 3);
const report = newReport('en-IN', { now });
const words = 'I lost 2700 rupees from SBI yesterday at 7 pm through PhonePe after a fake KYC call. My UTR was 456789012345. The caller used demo@upi and called from 9876501234.';
report.fields = proposedFields([words], [words], 'en-IN', 'typed', now);

describe('confirmed report action builders', () => {
  it('extracts date, amount, bank, UTR and suspect contacts from actual user words', () => {
    expect(report.fields).toMatchObject({
      amount: { value: 2700, source: 'typed' }, bank: { value: 'State Bank of India (SBI)' },
      utr: { value: '456789012345' }, suspectUpi: { value: 'demo@upi' }, suspectPhone: { value: '9876501234' },
    });
    expect(new Date(String(report.fields.time?.value))).toEqual(new Date(2026, 11, 11, 19));
    expect(proposedFields(['I lost 8000 rupees.'], ['What is UPI?'], 'en-IN', 'typed', now)).toEqual({});
  });
  it.each(['It happened yesterday.', 'It happened on 2026-12-11.', 'It happened on 11 December 2026.'])('keeps the date without inventing a time for %s', phrase => {
    const f = proposedFields([phrase], [phrase], 'en-IN', 'typed', now);
    expect(f.time?.value).toBe('2026-12-11');
    const onlyDate = { ...report, fields: f };
    expect(complaintDraft(onlyDate).rows[0]).toEqual({ key: 'time', label: 'Incident date', value: '11/12/2026' });
    expect(buildComplaintText(onlyDate)).toMatch(/Approx. time of incident: Not known/);
    expect(buildBankMessage(onlyDate)).not.toMatch(/at about|12:00/);
    expect(callDraft(onlyDate).text).not.toContain('12:00');
  });
  it('builds a telephone script with the confirmed amount and a fixed dial target', () => {
    const call = callDraft(report);
    expect(call.url).toBe('tel:1930');
    expect(call.text).toContain('₹2,700');
    expect(call.text).toContain('SBI');
  });
  it('builds pasteable fields and a complaint without adding missing facts', () => {
    const draft = complaintDraft(report);
    expect(draft.url).toBe('https://cybercrime.gov.in');
    expect(draft.text).toContain('₹2,700');
    expect(draft.rows.find(r => r.key === 'utr')?.value).toBe('456789012345');
    expect(draft.rows.find(r => r.key === 'time')?.value).toBe('11/12/2026 07:00 PM');
    expect(complaintDraft(newReport('en-IN')).rows).toEqual([]);
    expect(draft.text).not.toMatch(/was filed|has been filed/i);
  });
  it('encodes a mail draft with a subject and body, leaving the recipient for the user', () => {
    const draft = disputeDraft(report);
    const url = new URL(draft.url);
    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe('');
    expect(url.searchParams.get('subject')).toBe(draft.subject);
    expect(url.searchParams.get('body')).toBe(draft.text);
    expect(draft.text).toContain('456789012345');
  });
  it('includes a source and purpose for a matching bank and no number for an unknown bank', () => {
    expect(blockChecklist('SBI').contact).toMatchObject({ numbers: ['1800 11 1109'], url: expect.stringContaining('sbi.bank.in') });
    expect(blockChecklist('State Bank of India (SBI)').contact).toEqual(blockChecklist('SBI').contact);
    expect(blockChecklist('PNB').contact?.purpose).toBe('customer care');
    for (const name of ['SBI Lookalike Bank', 'Unknown', '', 'constructor']) expect(blockChecklist(name).contact).toBeNull();
    expect(blockChecklist('Unknown').steps.join(' ')).toMatch(/UPI.*card.*net banking/s);
  });
  it('produces a private, importable three-day reminder including a display alarm across a month boundary', () => {
    const reminder = calendarReminder('case\r\n123', new Date(2026, 11, 30, 18, 31));
    expect(reminder.due).toEqual(new Date(2027, 0, 2, 10));
    expect(reminder.text).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2.0\r\n/);
    expect(reminder.text).toMatch(/BEGIN:VALARM\r\nTRIGGER:PT0M/);
    expect(reminder.text).toMatch(/UID:case123-[^\r\n]+@turant\.local\r\n/);
    expect(reminder.text).toMatch(/END:VEVENT\r\nEND:VCALENDAR\r\n$/);
    expect(reminder.text).not.toContain('456789012345');
    expect(new URL(whatsappLink(familyMessage)).searchParams.get('text')).toBe(familyMessage);
  });
  it('drops unknown model commands and untrusted destinations', () => {
    expect(parseProposals([{ kind: 'run_code' }, { kind: 'call_1930', url: 'tel:12345678' }])).toEqual([{ kind: 'call_1930' }]);
  });
});
