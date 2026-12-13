import { describe, expect, it } from 'vitest';
import { extractFields } from './extract';
import { amountInWords, formatINR, formatMoney, groupDigits, maskAccount, spokenDigits } from './format';
import {
  build1930Script,
  buildBankMessage,
  buildComplaintText,
  buildPortalDescription,
  PORTAL_BANNED,
  buildFamilyMessage,
  buildSpokenSummary,
  buildCallSummary,
  displayValue,
  whatsappLink,
} from './outputs';
import { mergeExtraction, needsPoliceVisit, newReport, type Report } from './report';
import { SAMPLE_STORIES } from '../i18n/samples';
import { STRINGS, t } from '../i18n/strings';

const NOW = new Date(2026, 10, 21, 12, 0, 0);

function sampleReport(): Report {
  const r = newReport('hi-IN', { now: NOW });
  const text = SAMPLE_STORIES['hi-IN'];
  r.turns = [text];
  r.fields = mergeExtraction({}, extractFields(text, { now: NOW }), { source: 'voice', mode: 'story' }).fields;
  r.fields.utr = { value: '456789012345', confidence: 0.95, source: 'voice' };
  r.fields.suspectAccount = { value: '50100234567812', confidence: 0.85, source: 'voice' };
  return r;
}

describe('format', () => {
  it('formats rupees the Indian way', () => {
    expect(formatINR(5000)).toBe('₹5,000');
    expect(formatMoney(10000, 'USD')).toBe('$10,000');
    expect(formatMoney(10000)).toBe('₹10,000');
    expect(formatINR(250000)).toBe('₹2,50,000');
  });
  it('writes amounts in words', () => {
    expect(amountInWords(5000)).toBe('Five Thousand');
    expect(amountInWords(4999)).toBe('Four Thousand Nine Hundred Ninety Nine');
    expect(amountInWords(250000)).toBe('Two Lakh Fifty Thousand');
  });
  it('groups and speaks digits in fours', () => {
    expect(groupDigits('456789012345')).toBe('4567 8901 2345');
    expect(spokenDigits('456789012345')).toBe('4 5 6 7, 8 9 0 1, 2 3 4 5');
  });
  it('masks account numbers to the last 4 digits', () => {
    expect(maskAccount('50100234567812')).toBe('XXXX7812');
  });
});

describe('action outputs', () => {
  const r = sampleReport();

  it('builds a 4-line 1930 script in Hindi', () => {
    const lines = build1930Script(r, 'hi-IN', { now: NOW });
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('₹5,000');
    expect(lines[0]).toContain('State Bank of India (SBI)');
    expect(lines[0]).toMatch(/[ऀ-ॿ]/); // Devanagari
    expect(lines[1]).toContain('नकली KYC');
    expect(lines[2]).toContain('4567 8901 2345');
    expect(lines[3]).toContain('rahul.kyc@ybl');
    expect(lines.join(' ')).not.toContain('50100234567812');
  });

  it('speaks the UTR digit by digit', () => {
    const lines = build1930Script(r, 'hi-IN', { now: NOW, spoken: true });
    expect(lines[2]).toContain('4 5 6 7, 8 9 0 1, 2 3 4 5');
  });

  it('builds scripts in every language', () => {
    for (const lang of Object.keys(STRINGS) as Report['lang'][]) {
      const lines = build1930Script(r, lang, { now: NOW });
      expect(lines).toHaveLength(4);
      expect(lines.every((l) => l.length > 10 && !l.includes('{'))).toBe(true);
    }
  });

  it('builds a portal-style English complaint with masked account', () => {
    const text = buildComplaintText(r, NOW);
    expect(text).toContain('Online Financial Fraud');
    expect(text).toContain('UPI Related Frauds');
    expect(text).toContain('Transaction ID / UTR No.: 456789012345');
    expect(text).toContain('21/11/2026');
    expect(text).toContain('11:50 AM');
    expect(text).toContain('Rupees Five Thousand only');
    expect(text).toContain('11:50 AM, I received a call');
    expect(text).toContain('rahul.kyc@ybl');
    expect(text).toContain('XXXX7812');
    expect(text).not.toContain('50100234567812');
    const description = text.split('4. INCIDENT DESCRIPTION\n')[1].split('\n')[0];
    expect(description.length).toBeGreaterThan(200); // portal minimum
  });

  it('omits the transcript and the old amount from a corrected complaint', () => {
    const corrected = {
      ...r,
      fields: { ...r.fields, amount: { value: 250000, confidence: 1, source: 'tap' as const } },
      turns: ['I lost ₹2,00,000. It was two lakh rupees.'],
    };
    const heading = "5. VICTIM'S OWN WORDS (voice transcript)";
    const full = buildComplaintText(corrected);
    expect(full).toContain(`\n\n${heading}\n"${corrected.turns[0]}"`);

    const text = buildComplaintText(corrected, { includeTranscript: false });
    expect(text).toContain('Amount (Rs.): ₹2,50,000');
    expect(text).not.toContain('250000 (₹');
    expect(text).not.toContain(heading);
    expect(text).not.toMatch(/2,00,000|two lakh rupees/i);
    expect(text.endsWith(buildPortalDescription(corrected))).toBe(true);

    const withAck = buildComplaintText({ ...corrected, ack: 'DEMO-ACK' }, NOW, { includeTranscript: false });
    expect(withAck).toBe(`${text}\n\nAcknowledgement no.: DEMO-ACK`);
  });

  it('does not infer reporting delay from the date the complaint was generated', () => {
    const later = new Date(2026, 10, 26, 12, 0, 0);
    expect(buildComplaintText(r, later)).not.toContain('Delay in reporting');
  });

  it('builds a bank message', () => {
    const msg = buildBankMessage(r);
    expect(msg).toContain('State Bank of India (SBI)');
    expect(msg).toContain('UTR / Transaction ID: 456789012345');
    expect(msg).toContain('Block my UPI');
    expect(msg).not.toContain('50100234567812');
  });

  it('leaves approval and previous reporting to the person, including when they entered a PIN', () => {
    const corrected = { ...r, turns: ['The caller tricked me into approving the payment.'] };
    for (const text of [buildBankMessage(corrected), buildPortalDescription(corrected), buildComplaintText(corrected)]) {
      expect(text).not.toMatch(/without my consent|did not authorise|did not share this payment willingly|I am reporting it on the 1930/i);
    }
  });

  it('uses suspected fraud in the bank subject', () => {
    const subject = buildBankMessage(r).split('\n').find((line) => line.startsWith('Subject: '));
    expect(subject).toBe('Subject: Suspected fraud involving ₹5,000 - please block and raise dispute');
  });

  it('builds a WhatsApp link', () => {
    const link = whatsappLink(buildFamilyMessage(r, 'hi-IN'));
    expect(link.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(link.split('text=')[1])).toContain('₹5,000');
  });

  it('builds a spoken summary with grouped digits', () => {
    const s = buildSpokenSummary(r, 'hi-IN', NOW);
    expect(s).toContain('4 5 6 7, 8 9 0 1, 2 3 4 5');
    expect(s).toContain(t('hi-IN', 'isThisRight'));
  });

  it('shows the account masked on cards', () => {
    expect(displayValue('suspectAccount', r.fields, 'hi-IN', NOW)).toBe('XXXX7812');
  });

  it('works with missing fields', () => {
    const empty = newReport('en-IN', { now: NOW });
    expect(build1930Script(empty, 'en-IN')[2]).toContain('do not have the UTR');
    expect(buildComplaintText(empty, NOW)).toContain('Not known');
  });
});

describe('police advice', () => {
  it('above 1 lakh or older than 3 days', () => {
    expect(needsPoliceVisit({ amount: { value: 150000, confidence: 1, source: 'typed' } }, NOW)).toBe(true);
    expect(needsPoliceVisit({ amount: { value: 5000, confidence: 1, source: 'typed' } }, NOW)).toBe(false);
    const old = new Date(NOW.getTime() - 4 * 86_400_000).toISOString();
    expect(needsPoliceVisit({ time: { value: old, confidence: 1, source: 'typed' } }, NOW)).toBe(true);
  });
});

describe('translations', () => {
  it('falls back to English for missing keys', () => {
    expect(t('ta-IN', 'langSpeak')).toBe('Say your language');
  });
  it('every language has the v2 screen strings (no English fallback on screen)', () => {
    const keys = ['back', 'send', 'save', 'iHeard', 'typeHere', 'f_utr', 'f_suspectUpi', 'f_suspectPhone', 'f_paymentApp', 'statusDraft', 'statusReady', 'deleteAll', 'noReports', 'privacyNote', 'copy', 'copyDesc', 'openPortal', 'bankMsgTitle', 'whatsappFamily', 'ackLabel', 'newReport', 'policeAdvice', 'conflictTitle', 'summaryIntro', 'familyMsg', 'sayMore', 'continue'] as const;
    for (const [lang, s] of Object.entries(STRINGS)) {
      for (const k of keys) expect(s[k], `${lang}.${k}`).toBeTruthy();
    }
  });
  it('every language has the key screen strings and spoken questions', () => {
    const keys = ['homeMic', 'alertStrip', 'sorryRetry', 'q_amount', 'q_time', 'q_scamType', 'q_bank', 'q_utr', 'q_suspect', 'reviewTitle', 'actionTitle', 'script1', 'check_otp'] as const;
    for (const [lang, s] of Object.entries(STRINGS)) {
      for (const k of keys) expect(s[k], `${lang}.${k}`).toBeTruthy();
    }
  });
});

describe('portal description', () => {
  it('is at least 200 chars, has no banned characters and keeps UPI IDs out', () => {
    const d = buildPortalDescription(sampleReport());
    expect(d.length).toBeGreaterThanOrEqual(200);
    expect(d).not.toMatch(PORTAL_BANNED);
    expect(d).not.toContain('@');
    expect(d).toContain('456789012345');
  });
  it('still reaches 200 chars when fields are missing', () => {
    const d = buildPortalDescription(newReport('en-IN', { now: NOW }));
    expect(d.length).toBeGreaterThanOrEqual(200);
    expect(d).not.toMatch(PORTAL_BANNED);
  });
});

describe('fake customer care, told the way it happened', () => {
  const story = (said: string) => {
    const r = newReport('en-IN', { now: NOW });
    r.turns = [said];
    r.fields = { scamType: { value: 'fake_customer_care', confidence: 0.9, source: 'voice' }, amount: { value: 18500, confidence: 0.95, source: 'voice' } };
    return buildPortalDescription(r);
  };
  it('a call that installed AnyDesk', () => {
    const d = story('Someone called pretending to be HDFC customer care, made me install AnyDesk and 18,500 went');
    expect(d).toContain('A person pretending to be customer care contacted me and made me install the screen-sharing app AnyDesk.');
    expect(d).not.toContain('I contacted');
  });
  it('a number found online', () => {
    expect(story('I searched the Swiggy customer care number on Google and called it, he sent a link')).toContain('I called a customer care number I found online, and the person asked me to make a payment or install an app.');
  });
});

describe('1930 script with values still unknown', () => {
  const r = () => {
    const x = newReport('en-IN', { now: NOW });
    x.fields = { scamType: { value: 'otp_shared', confidence: 0.9, source: 'voice' } };
    return x;
  };
  it('reads as sentences, not "not known was taken"', () => {
    const en = build1930Script(r(), 'en-IN', { now: NOW });
    expect(en[0]).toBe('Hello, I want to report an online payment fraud. Money was taken from my bank account.');
    expect(en[1]).toBe('Type of fraud: Shared an OTP.');
    const hi = build1930Script(r(), 'hi-IN', { now: NOW });
    expect(hi[0]).toContain('मेरे बैंक खाते से पैसे कट गए हैं।');
    expect(hi[1].startsWith('धोखे का तरीका')).toBe(true);
  });
});

describe('family message with values still unknown', () => {
  it('reads as a sentence', () => {
    const x = newReport('en-IN', { now: NOW });
    expect(buildFamilyMessage(x, 'en-IN').startsWith('I lost money in an online fraud. I am reporting')).toBe(true);
    expect(buildFamilyMessage(x, 'hi-IN')).toContain('पैसे गए।');
  });
});

describe('money in another currency', () => {
  const r = newReport('en-IN', { now: NOW });
  r.turns = ['Someone took $10,000 from my account'];
  r.fields = mergeExtraction({}, extractFields(r.turns[0], { now: NOW }), { source: 'voice', mode: 'story' }).fields;
  it('shows and writes dollars, never rupees', () => {
    expect(displayValue('amount', r.fields, 'en-IN')).toBe('$10,000');
    expect(buildPortalDescription(r)).toContain('USD 10000 (US Dollars Ten Thousand only)');
    expect(buildComplaintText(r, NOW)).toContain('Amount: USD 10000');
    expect(buildBankMessage(r)).toContain('$10,000 was debited');
    expect(needsPoliceVisit(r.fields, NOW)).toBe(true); // about ₹8.5 lakh
  });
  it('a keypad correction is rupees again', () => {
    const typed = { ...r.fields, amount: { value: 5000, confidence: 1, source: 'tap' as const } };
    expect(displayValue('amount', typed, 'en-IN')).toBe('₹5,000');
  });
});

describe('call summary (voice call card)', () => {
  it('lists what was noted, what is missing, the 1930 script and next steps with the bank', () => {
    const r = newReport('en-IN', { now: NOW });
    r.fields = mergeExtraction({}, extractFields('Yesterday at 7 pm I lost 5000 rupees from my SBI account after a fake KYC call.', { now: NOW }), { source: 'voice', mode: 'story' }).fields;
    const s = buildCallSummary(r, 'en-IN', NOW);
    expect(s).toMatch(/^Turant call summary · /);
    expect(s).toContain('5,000');
    expect(s).toContain('Say this on the 1930 call:');
    expect(s).toContain('Call State Bank of India (SBI) to block your card');
    expect(s).toContain('cybercrime.gov.in');
    expect(s).not.toMatch(/Still needed/);
    expect(s).not.toMatch(/police station/);
  });

  it('an empty report says what is still needed; Hindi call, Hindi card; big amounts add the police step', () => {
    const empty = buildCallSummary(newReport('en-IN', { now: NOW }), 'en-IN', NOW);
    expect(empty).toContain('Nothing yet');
    expect(empty).toMatch(/Still needed: .*,/);
    expect(empty).toContain('Call your bank');
    const r = newReport('hi-IN', { now: NOW });
    r.fields = { amount: { value: 250000, confidence: 0.9, source: 'voice' } };
    const hi = buildCallSummary(r, 'hi-IN', NOW);
    expect(hi).toMatch(/^Turant कॉल का सार/);
    expect(hi).toContain('पुलिस स्टेशन');
  });
});
