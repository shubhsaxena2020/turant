import { describe, expect, it } from 'vitest';
import { currentRevision, publish } from './case';
import { parseEvidence, reviewEvidence } from './evidence';
import { buildPacket, buildPoliceLetter } from './filings';
import { missionSnapshot } from './missionLedger';
import { inspectTrail, linkLead, lookupInputs, reportLeads, trailText } from './trail';
import { newReport } from './report';
import { publicInputs } from './trail';

const at = new Date('2026-12-13T00:00:00Z');
const fields = { suspectUpi: { value: 'sample@ybl', source: 'typed' as const, confidence: 1 } };

describe('money trail at case confirmation', () => {
  it('persists a sourced PSP, distinguishes the account bank and finds a local police office without network access', () => {
    const report = newReport('en-IN');
    report.turns = ['Someone sent https://sbi-kyc.example/prompt.apk?token=private'];
    const leads = { ...reportLeads(report), city: 'Dwarka, New Delhi' };
    const { record } = publish(null, 'case', fields, at, { baseRev: null, trailLeads: leads });
    const snapshot = missionSnapshot(record)!;
    expect(snapshot.trail?.routing).toMatchObject({ source: expect.stringContaining('npci.org.in'), checked: '2026-12-13' });
    const bank = buildPacket(snapshot, { channel: 'bank' }).draft;
    const police = buildPoliceLetter(snapshot);
    for (const doc of [bank, police]) {
      expect(doc).toContain('PhonePe through Yes Bank (payment service provider)');
      expect(doc).toContain('Beneficiary account bank unverified');
      expect(doc).toContain('Dwarka North Police Station');
      expect(doc).toContain('Possible bank lookalike');
      expect(doc).toContain('.apk');
      expect(doc).not.toContain('token=private');
    }
    expect(record.events[record.events.length - 1].kind).toBe('step');
    expect(lookupInputs(fields, leads)).toEqual({ upi: 'sample@ybl', domain: 'sbi-kyc.example' });
    expect(trailText(inspectTrail({}, { city: 'Unknown City' }))).toContain('No cyber police station verified');
  });

  it('uses only receipt-labelled beneficiary banks on disputed payments, scoped to each bank letter', () => {
    let ledger = parseEvidence('SBI debited INR 100 to sample@ybl; beneficiary bank: HDFC Bank; UTR 000000000001\nICICI Bank debited INR 50 to another@oksbi; beneficiary bank: Axis Bank; UTR 000000000002');
    for (const r of ledger.transactions) ledger = reviewEvidence(ledger, r.id, 'disputed');
    const { record } = publish(null, 'case', {}, at, { baseRev: null, ledger });
    const snap = missionSnapshot(record)!;
    expect(snap.trail?.payments).toHaveLength(2);
    const bank = buildPacket(snap, { channel: 'bank', bank: 'SBI' }).draft;
    expect(bank).toContain('Beneficiary bank on the receipt: HDFC');
    expect(bank).toContain('Yes Bank');
    expect(bank).not.toContain('Axis Bank');
    const police = buildPoliceLetter(snap);
    expect(police).toContain('Beneficiary bank on the receipt: Axis');
    expect(publicInputs({}, {}, ledger)).toEqual({});
    ledger = reviewEvidence(ledger, ledger.transactions[1].id, 'legitimate');
    expect(publicInputs({}, {}, ledger)).toEqual({ upi: 'sample@ybl' });
  });

  it('retains earlier findings in the pinned revision and removes a receipt lead after a payee correction', () => {
    const initial = publish(null, 'case', fields, at, { baseRev: null, trailLeads: { receiptBank: 'Axis Bank' } }).record;
    const checked = publish(initial, 'case', fields, at, { baseRev: 1, trailChecks: { checked: '2026-12-13', mentions: [] } }).record;
    const nextFields = { suspectUpi: { ...fields.suspectUpi, value: 'different@paytm' } };
    const next = publish(checked, 'case', nextFields, at, { baseRev: 2 }).record;
    expect(currentRevision(next).trail?.leads.receiptBank).toBeUndefined();
    expect(currentRevision(next).trail?.checks).toBeUndefined();
    expect(missionSnapshot(next, 2)?.trail?.beneficiary.text).toContain('Axis Bank');
    expect(publish(next, 'case', fields, at, { baseRev: 2, trailChecks: { checked: '2026-12-13', mentions: [] } }).conflict).toBe(true);
  });

  it('checks host boundaries, Unicode, and APK paths without storing userinfo, path, query, or fragment', () => {
    expect(linkLead('https://name:password@बैंक.example/a%2eapk?otp=123456#frag')).toEqual({ host: expect.stringMatching(/^xn--/), apk: true, userinfo: true });
    expect(linkLead('download.apk')).toEqual({ apk: true });
    expect(linkLead('file:///test.apk')).toEqual({});
    expect(linkLead('http://localhost/')).toEqual({});
    for (const url of ['https://login.sbi.bank.in', 'https://uidai.gov.in']) expect(trailText(inspectTrail({}, linkLead(url)))).not.toContain('lookalike');
    expect(trailText(inspectTrail({}, linkLead('https://uidai.gov.in.bad.example')))).toContain('government lookalike');
    expect(trailText(inspectTrail({}, linkLead('https://hdffc.example')))).toContain('bank lookalike');
    for (const url of ['https://bad.example/a?file=x.apk', 'https://bad.example/a.apk/index.html'])
      expect(trailText(inspectTrail(fields, linkLead(url)))).not.toContain('installation package');
  });
  it('carries role-labelled CSV evidence but leaves conflicted or duplicate payee columns unresolved', () => {
    const csv = 'Bank,Debit,Credit,Payee VPA,Beneficiary Bank\nSBI,100,,sample@ybl,HDFC Bank';
    const parsed = parseEvidence({ text: csv, kind: 'csv' });
    expect(parsed.evidence[0]).toMatchObject({ payeeUpi: 'sample@ybl', beneficiaryBank: expect.stringContaining('HDFC') });
    expect(parsed.transactions[0].origins.find(o => o.field === 'payeeUpi')?.location).toContain('column 4');
    const repeated = parseEvidence({ text: 'Debit,Credit,Payee VPA,Payee VPA\n100,,aab@ybl,bbc@ybl', kind: 'csv' });
    expect(repeated.evidence[0].payeeUpi).toBeUndefined();
  });
});
