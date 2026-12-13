import { describe, expect, it } from 'vitest';
import { detectIntent, detectLanguage, extractFields, spokenAmountDigits, normalize, parseCorrection } from './extract';
import { mergeExtraction, newReport, pendingQuestions, type Fields } from './report';
import { SAMPLE_ANSWERS, SAMPLE_STORIES } from '../i18n/samples';

// Fixed "now": 21 Nov 2026, 12:00 local time.
const NOW = new Date(2026, 10, 21, 12, 0, 0);
const minutesAgo = (iso: string | undefined) => (NOW.getTime() - new Date(iso!).getTime()) / 60_000;
const at = (iso: string | undefined) => new Date(iso!);

function toFields(text: string): Fields {
  return mergeExtraction({}, extractFields(text, { now: NOW }), { source: 'voice', mode: 'story' }).fields;
}

describe('acceptance test (spec)', () => {
  const sentence =
    'Mere account se paanch hazaar rupaye kat gaye, das minute pehle ek aadmi ne bola KYC update karo, SBI ka account hai, UPI ID tha rahul.kyc@ybl';

  it('extracts amount, time, scam type, bank and suspect UPI', () => {
    const ext = extractFields(sentence, { now: NOW });
    expect(ext.amount?.value).toBe(5000);
    expect(minutesAgo(ext.time?.value)).toBeCloseTo(10, 5);
    expect(ext.scamType?.value).toBe('fake_kyc');
    expect(ext.bank?.value).toBe('State Bank of India (SBI)');
    expect(ext.suspectUpi?.value).toBe('rahul.kyc@ybl');
    expect(ext.utr).toBeUndefined();
    expect(ext.suspectPhone).toBeUndefined();
  });

  it('then asks only for the UTR', () => {
    expect(pendingQuestions(toFields(sentence))).toEqual(['utr']);
  });

  it('works for the Devanagari version the browser recogniser returns', () => {
    const deva =
      'मेरे अकाउंट से पाँच हज़ार रुपये कट गए, दस मिनट पहले एक आदमी ने बोला केवाईसी अपडेट करो, एसबीआई का अकाउंट है, यूपीआई आईडी था rahul.kyc@ybl';
    const ext = extractFields(deva, { now: NOW });
    expect(ext.amount?.value).toBe(5000);
    expect(minutesAgo(ext.time?.value)).toBeCloseTo(10, 5);
    expect(ext.scamType?.value).toBe('fake_kyc');
    expect(ext.bank?.value).toBe('State Bank of India (SBI)');
    expect(ext.suspectUpi?.value).toBe('rahul.kyc@ybl');
    expect(pendingQuestions(toFields(deva))).toEqual(['utr']);
  });

  it('handles the Chrome hi-IN style output with digits and the rupee sign', () => {
    const ext = extractFields('मेरे अकाउंट से ₹5000 कट गए 10 मिनट पहले केवाईसी अपडेट के लिए कॉल आया था SBI का अकाउंट है', { now: NOW });
    expect(ext.amount?.value).toBe(5000);
    expect(minutesAgo(ext.time?.value)).toBeCloseTo(10, 5);
    expect(ext.scamType?.value).toBe('fake_kyc');
    expect(ext.bank?.value).toBe('State Bank of India (SBI)');
  });
});

describe('amounts', () => {
  const amount = (text: string, hint?: 'amount') => extractFields(text, { now: NOW, hint }).amount?.value;
  it.each([
    ['₹4,999 kat gaye', 4999],
    ['₹4,999', 4999],
    ['4999 rupees', 4999],
    ['Rs.4999 debited', 4999],
    ['saade teen hazaar', 3500],
    ['saade teen hazaar rupaye gaye', 3500],
    ['five thousand', 5000],
    ['I lost five thousand rupees', 5000],
    ['four thousand nine hundred and ninety nine rupees', 4999],
    ['do lakh', 200000],
    ['do lakh rupaye nikal gaye', 200000],
    ['dedh lakh', 150000],
    ['dhai hazaar rupaye', 2500],
    ['paune paanch hazaar', 4750],
    ['1,00,000 rupaye', 100000],
    ['2 lakh 50 hazaar', 250000],
    ['पांच हज़ार रुपये', 5000],
    ['पाँच हजार रुपए कट गए', 5000],
    ['साढ़े तीन हज़ार', 3500],
    ['दो लाख रुपये', 200000],
    ['৫০০০ টাকা কেটে গেছে', 5000],
    ['5000 ரூபாய் போய்விட்டது', 5000],
  ])('%s -> %d', (text, expected) => {
    expect(amount(text)).toBe(expected);
  });

  it('accepts a bare number when answering the amount question', () => {
    expect(amount('5999', 'amount')).toBe(5999);
  });

  it('reads an amount said digit by digit right before the currency word', () => {
    expect(amount('ನನ್ನ ಒಂದು ಐದು ತ್ರಿಪಲ್ ಸೊನ್ನೆ ರೂಪಾಯಿ ಹೋಯಿತು ಅಕ್ಸಿಸ್ ಬ್ಯಾಂಕ್')).toBe(15000);
    expect(amount('ನನ್ನ ಒಂದು ಐದು ಟ್ರಿಪಲ್ ಸೊನ್ನೆ ರೂಪಾಯಿ ಹೋಯಿತು')).toBe(15000);
    expect(amount('I lost one five triple zero rupees')).toBe(15000);
    expect(amount('मेरे दो पांच शून्य शून्य रुपये कट गए')).toBe(2500);
    // a read-out ID stays an ID: an ID word before it, or too many digits for an amount
    expect(spokenAmountDigits('UTR नंबर चार तीन दो एक रुपये')).toBe('UTR नंबर चार तीन दो एक रुपये');
    expect(spokenAmountDigits('नौ आठ सात छह पांच चार तीन दो रुपये')).toBe('नौ आठ सात छह पांच चार तीन दो रुपये');
    expect(spokenAmountDigits('5 0 0 0 rupees')).toBe('5 0 0 0 rupees'); // bare digits: unchanged
  });

  it('keeps a foreign currency instead of calling it rupees', () => {
    const cur = (text: string) => {
      const a = extractFields(text, { now: NOW }).amount;
      return a && [a.value, a.currency];
    };
    expect(cur('Someone took $10,000 from my account')).toEqual([10000, 'USD']);
    expect(cur('$10,000')).toEqual([10000, 'USD']);
    expect(cur('I lost 10,000 dollars')).toEqual([10000, 'USD']);
    expect(cur('ten thousand dollars gaye')).toEqual([10000, 'USD']);
    expect(cur('दस हज़ार डॉलर कट गए')).toEqual([10000, 'USD']);
    expect(cur('500 euros were debited')).toEqual([500, 'EUR']);
    expect(cur('£2,000 gone')).toEqual([2000, 'GBP']);
    expect(cur('3000 dirham kat gaye')).toEqual([3000, 'AED']);
    expect(cur('5000 rupees kat gaye')).toEqual([5000, undefined]);
    expect(cur('₹4,999 kat gaye')).toEqual([4999, undefined]);
  });

  it('does not mistake time or people for an amount', () => {
    expect(amount('das minute pehle ek aadmi ne call kiya')).toBeUndefined();
    expect(amount('kal shaam 7 baje')).toBeUndefined();
    expect(amount('UTR 456789012345')).toBeUndefined();
  });
});

describe('UTR, phone, account', () => {
  it('reads a 12-digit UTR spoken digit by digit', () => {
    expect(extractFields('4 5 6 7 8 9 0 1 2 3 4 5', { now: NOW, hint: 'utr' }).utr?.value).toBe('456789012345');
  });
  it('reads a 12-digit UTR as one block', () => {
    expect(extractFields('UTR number hai 456789012345', { now: NOW }).utr?.value).toBe('456789012345');
  });
  it('reads a UTR in groups and in digit words', () => {
    expect(extractFields('utr 4567 8901 2345', { now: NOW }).utr?.value).toBe('456789012345');
    expect(extractFields('four five six seven eight nine zero one two three four five', { now: NOW, hint: 'utr' }).utr?.value).toBe('456789012345');
  });
  it('finds the UTR when a bank SMS is read aloud', () => {
    expect(extractFields(SAMPLE_ANSWERS.utr!, { now: NOW, hint: 'utr' }).utr?.value).toBe('456789012345');
    const sms = 'Rs.5000 debited from A/c XX4321 to VPA rahul.kyc@ybl. UPI Ref No 4 5 6 7 8 9 0 1 2 3 4 5. Not you? Call your bank.';
    const ext = extractFields(sms, { now: NOW, hint: 'utr' });
    expect(ext.utr?.value).toBe('456789012345');
    expect(ext.amount?.value).toBe(5000);
    expect(ext.suspectUpi?.value).toBe('rahul.kyc@ybl');
  });
  it('reads a 10-digit phone number', () => {
    expect(extractFields('uska number 9876543210 tha', { now: NOW }).suspectPhone?.value).toBe('9876543210');
    expect(extractFields('his number was 98765 43210', { now: NOW }).suspectPhone?.value).toBe('9876543210');
    expect(extractFields('call aaya +91 98765 43210 se', { now: NOW }).suspectPhone?.value).toBe('9876543210');
  });
  it('ignores numbers that cannot be Indian mobiles', () => {
    expect(extractFields('number 1234567890', { now: NOW }).suspectPhone).toBeUndefined();
  });
  it('reads a suspect account number with context', () => {
    expect(extractFields('account number 50100234567812', { now: NOW }).suspectAccount?.value).toBe('50100234567812');
  });
});

describe('time', () => {
  const time = (text: string) => extractFields(text, { now: NOW }).time?.value;
  it('kal shaam 7 baje -> yesterday 19:00', () => {
    const d = at(time('kal shaam 7 baje'));
    expect(d.getDate()).toBe(20);
    expect(d.getHours()).toBe(19);
    expect(d.getMinutes()).toBe(0);
  });
  it('yesterday 7 pm -> yesterday 19:00', () => {
    const d = at(time('yesterday 7 pm'));
    expect(d.getDate()).toBe(20);
    expect(d.getHours()).toBe(19);
  });
  it('कल शाम 7 बजे -> yesterday 19:00', () => {
    const d = at(time('कल शाम 7 बजे'));
    expect(d.getDate()).toBe(20);
    expect(d.getHours()).toBe(19);
  });
  it('relative times', () => {
    expect(minutesAgo(time('10 minute pehle'))).toBeCloseTo(10, 5);
    expect(minutesAgo(time('20 minutes ago'))).toBeCloseTo(20, 5);
    expect(minutesAgo(time('do ghante pehle'))).toBeCloseTo(120, 5);
    expect(minutesAgo(time('aadha ghanta pehle'))).toBeCloseTo(30, 5);
    expect(minutesAgo(time('3 din pehle'))).toBeCloseTo(3 * 24 * 60, 5);
    expect(minutesAgo(time('१५ मिनट पहले'))).toBeCloseTo(15, 5);
    expect(minutesAgo(time('10 मिनिटांपूर्वी'))).toBeCloseTo(10, 5);
  });
  it('abhi -> now', () => {
    expect(minutesAgo(time('abhi abhi hua'))).toBeCloseTo(0, 5);
  });
  it('aaj subah 9:30', () => {
    const d = at(time('aaj subah 9:30 baje'));
    expect(d.getDate()).toBe(21);
    expect(d.getHours()).toBe(9);
    expect(d.getMinutes()).toBe(30);
  });
  it('saade saat baje (half past seven) without a day goes to the last past occurrence', () => {
    const d = at(time('shaam saade saat baje'));
    expect(d.getDate()).toBe(20); // 19:30 today is still in the future at 12:00
    expect(d.getHours()).toBe(19);
    expect(d.getMinutes()).toBe(30);
  });
  it('parso raat', () => {
    const d = at(time('parso raat'));
    expect(d.getDate()).toBe(19);
    expect(d.getHours()).toBe(22);
  });
});

describe('scam type, bank, app', () => {
  const ext = (text: string) => extractFields(text, { now: NOW });
  it('records OTP disclosure only when the speaker reports sharing it', () => {
    expect(ext('Nobody took any money yet. A caller is asking for my OTP. What should I do?').scamType).toBeUndefined();
    expect(ext('I did not share my OTP.').scamType).toBeUndefined();
    expect(ext('The bank sent my OTP.').scamType).toBeUndefined();
    expect(ext('He asked for the OTP and I told him no.').scamType).toBeUndefined();
    expect(ext('He asked for my OTP and I gave it some thought.').scamType).toBeUndefined();
    expect(ext('I shared my OTP with nobody.').scamType).toBeUndefined();
    expect(ext('What if I gave them my OTP?').scamType).toBeUndefined();
    expect(ext('He asked for the OTP and I gave it to him.').scamType?.value).toBe('otp_shared');
    expect(ext('Maine OTP usko bata diya.').scamType?.value).toBe('otp_shared');
    expect(ext('मैंने OTP उसे बता दिया।').scamType?.value).toBe('otp_shared');
    expect(ext('Maine OTP nahi bataya.').scamType).toBeUndefined();
    expect(ext('ఓటి పీ చెప్పాను').scamType?.value).toBe('otp_shared');
    expect(ext('They asked for my OTP and I gave them my OTP.').scamType?.value).toBe('otp_shared');
    expect(ext('The caller asked for an OTP to update my KYC.').scamType?.value).toBe('fake_kyc');
  });
  it.each([
    ['bank se call aaya KYC update karna hai', 'fake_kyc'],
    ['maine OTP bata diya', 'otp_shared'],
    ['google pe customer care number mila, usne AnyDesk download karwaya', 'fake_customer_care'],
    ['usne bola galti se paise bhej diye, wapas bhejo', 'wrong_transfer'],
    ['QR code scan kiya aur paise kat gaye', 'qr_scan'],
    ['telegram pe task diya, youtube like karne ka', 'investment_task'],
    ['video call record karke blackmail kar raha hai', 'sextortion'],
    ['I received a call saying my KYC is pending', 'fake_kyc'],
  ])('%s -> %s', (text, type) => {
    expect(ext(text).scamType?.value).toBe(type);
  });

  it.each([
    ['SBI', 'State Bank of India (SBI)'],
    ['state bank of india', 'State Bank of India (SBI)'],
    ['s b i ka account', 'State Bank of India (SBI)'],
    ['एसबीआई', 'State Bank of India (SBI)'],
    ['HDFC bank', 'HDFC Bank'],
    ['union bank of india', 'Union Bank of India'],
    ['bank of india', 'Bank of India'],
    ['पंजाब नेशनल बैंक', 'Punjab National Bank (PNB)'],
  ])('bank %s -> %s', (text, bank) => {
    expect(ext(text).bank?.value).toBe(bank);
  });

  it('does not read the bank from the suspect UPI handle', () => {
    expect(ext('UPI ID rahul@oksbi').bank).toBeUndefined();
    expect(ext('UPI ID rahul@oksbi').suspectUpi?.value).toBe('rahul@oksbi');
  });

  it('detects payment apps but not "phone pe call aaya"', () => {
    expect(ext('PhonePe se paise gaye').paymentApp?.value).toBe('PhonePe');
    expect(ext('Google Pay se bheja').paymentApp?.value).toBe('Google Pay');
    expect(ext('paytm').paymentApp?.value).toBe('Paytm');
    expect(ext('phone pe call aaya tha').paymentApp).toBeUndefined();
  });

  it('builds a spoken UPI ID ("rahul dot kyc at ybl")', () => {
    expect(ext('UPI ID rahul dot kyc at ybl').suspectUpi?.value).toBe('rahul.kyc@ybl');
    expect(ext('rahul.kyc at the rate ybl').suspectUpi?.value).toBe('rahul.kyc@ybl');
    expect(ext('my account at sbi').suspectUpi).toBeUndefined();
  });
});

describe('English transcripts', () => {
  it('extracts a full English story', () => {
    const e = extractFields(SAMPLE_STORIES['en-IN'], { now: NOW });
    expect(e.amount?.value).toBe(4999);
    expect(minutesAgo(e.time?.value)).toBeCloseTo(20, 5);
    expect(e.scamType?.value).toBe('qr_scan');
    expect(e.bank?.value).toBe('HDFC Bank');
    expect(e.paymentApp?.value).toBe('Google Pay');
    expect(e.suspectPhone?.value).toBe('9876543210');
    expect(pendingQuestions(toFields(SAMPLE_STORIES['en-IN']))).toEqual(['utr']);
  });
  it('extracts a second English story', () => {
    const e = extractFields('Yesterday 7 pm someone from fake customer care took two lakh rupees from my ICICI account', { now: NOW });
    expect(e.amount?.value).toBe(200000);
    expect(at(e.time?.value).getHours()).toBe(19);
    expect(e.scamType?.value).toBe('fake_customer_care');
    expect(e.bank?.value).toBe('ICICI Bank');
  });
});

describe('all language samples fill the required fields', () => {
  it.each(Object.entries(SAMPLE_STORIES))('%s', (_lang, story) => {
    const e = extractFields(story, { now: NOW });
    expect(e.amount?.value).toBeGreaterThan(0);
    expect(e.time).toBeDefined();
    expect(e.scamType).toBeDefined();
    expect(e.bank).toBeDefined();
    expect(pendingQuestions(toFields(story))).toEqual(['utr']);
  });
});

describe('voice corrections', () => {
  it('"amount galat hai 5999 tha" updates only the amount', () => {
    const c = parseCorrection('amount galat hai 5999 tha', { now: NOW });
    expect(c).toEqual({ field: 'amount', value: 5999, confidence: expect.any(Number) });
    const before = toFields(SAMPLE_STORIES['hi-IN']);
    const after = mergeExtraction(before, { [c!.field]: { value: c!.value, confidence: c!.confidence } }, {
      source: 'voice',
      mode: 'answer',
      overwrite: [c!.field],
    }).fields;
    expect(after.amount?.value).toBe(5999);
    for (const k of ['time', 'scamType', 'bank', 'suspectUpi'] as const) expect(after[k]).toEqual(before[k]);
  });
  it('bank correction prefers the last-mentioned bank', () => {
    expect(parseCorrection('bank SBI nahi HDFC tha')).toMatchObject({ field: 'bank', value: 'HDFC Bank' });
    expect(parseCorrection('बैंक गलत है, केनरा बैंक था')).toMatchObject({ field: 'bank', value: 'Canara Bank' });
  });
  it('infers the field from the value when none is named', () => {
    expect(parseCorrection('nahi, 456789012345 tha')).toMatchObject({ field: 'utr', value: '456789012345' });
    expect(parseCorrection('time galat hai, kal shaam 7 baje tha', { now: NOW })?.field).toBe('time');
    expect(parseCorrection('UPI ID galat hai, fraud.pay@ybl tha')).toMatchObject({ field: 'suspectUpi', value: 'fraud.pay@ybl' });
  });
  it('returns null when nothing usable is said', () => {
    expect(parseCorrection('hmm')).toBeNull();
  });
});

describe('intents and language names', () => {
  it.each([
    ['pata nahi', 'skip'],
    ['पता नहीं', 'skip'],
    ["I don't know", 'skip'],
    ['ek minute ruko', 'wait'],
    ['wait', 'wait'],
    ['haan sahi hai', 'yes'],
    ['nahi', 'no'],
  ])('%s -> %s', (text, intent) => {
    expect(detectIntent(text)).toBe(intent);
  });
  it('"ek minute pehle" is a time, not a wait', () => {
    expect(detectIntent('ek minute pehle')).toBeNull();
  });
  it.each([
    ['Tamil', 'ta-IN'],
    ['हिंदी', 'hi-IN'],
    ['mujhe bangla chahiye', 'bn-IN'],
    ['ಕನ್ನಡ', 'kn-IN'],
    ['English please', 'en-IN'],
  ])('language %s -> %s', (text, code) => {
    expect(detectLanguage(text)).toBe(code);
  });
});

describe('normalisation', () => {
  it('folds native digits and Indian commas', () => {
    expect(normalize('₹१,००,०००')).toBe('₹ 100000');
    expect(normalize('৫০০০')).toBe('5000');
  });
});

describe('report merge', () => {
  it('flags contradictions between story turns', () => {
    const first = toFields('5000 rupaye kat gaye');
    const r = mergeExtraction(first, extractFields('6000 rupaye kat gaye', { now: NOW }), { source: 'voice', mode: 'story' });
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0].field).toBe('amount');
    expect(r.fields.amount?.value).toBe(5000);
  });
  it('answers only fill gaps for other fields', () => {
    const first = toFields('5000 rupaye kat gaye');
    const r = mergeExtraction(first, extractFields('Rs 6000 debited UTR 456789012345', { now: NOW, hint: 'utr' }), {
      source: 'voice',
      mode: 'answer',
      overwrite: ['utr'],
    });
    expect(r.conflicts).toHaveLength(0);
    expect(r.fields.amount?.value).toBe(5000);
    expect(r.fields.utr?.value).toBe('456789012345');
  });
  it('skipped questions are not asked again', () => {
    const report = newReport('hi-IN');
    expect(pendingQuestions(report.fields, ['amount', 'utr'])).toEqual(['time', 'scamType', 'bank', 'suspect']);
  });
});

// Regressions found by harness/ (reference text and Whisper transcripts).
describe('harness regressions', () => {
  const x = (t: string, o = {}) => extractFields(t, { now: NOW, ...o });
  it('cross-language amounts, times and banks', () => {
    expect(x('என் SBI கணக்கிலிருந்து ஐயாயிரம் ரூபாயி போச்சு').amount?.value).toBe(5000);
    expect(x('ಎರಡು ಲಕ್ಷರೂಪಾಯಿ ತೆಗೆದರು').amount?.value).toBe(200000);
    expect(x('আমি গুগল পে দিয়ে বারো হাজার পাঠিয়ে দিলাম').amount?.value).toBe(12000); // not just "thousand"
    expect(x('না না কোয হাজার তাকা কেটেছে').amount).toBeUndefined(); // unreadable word before thousand: ask, don't say 1000
    expect(x('না না শোয হাজার তাকা কেটেছে').amount?.value).toBe(6000); // শোয right before হাজার = ছয়
    expect(minutesAgo(x('পাঁচ মিনিট আগে কেটে গেছে').time?.value)).toBeCloseTo(5, 5);
    expect(x('আমার স্টেট ব্যাংক থেকে টাকা গেছে').bank?.value).toBe('State Bank of India (SBI)');
  });
  it('investment, PAN-card and blackmail stories in every language', () => {
    expect(x('টেলিগ্রামে পার্ট টাইম জবের টাস্ক দিয়েছিল, তারপর ইনভেস্ট করতে বলল').scamType?.value).toBe('investment_task');
    expect(x('அப்புறம் இன்விஸ்ட் பண்ண சொன்னாங்க').scamType?.value).toBe('investment_task'); // ASR spelling
    expect(x('अडीच लाख रुपये गुंतवणुकीच्या नावाखाली घेतले').scamType?.value).toBe('investment_task');
    expect(x('बोला पैन कार्ड अपडेट करो वरना अकाउंट ब्लॉक हो जाएगा').scamType?.value).toBe('fake_kyc');
    expect(x('they recorded it and are now blackmailing me').scamType?.value).toBe('sextortion');
  });
  it('IDs read out digit by digit', () => {
    expect(x('पैसे कट गए, यूटीआर नंबर है 4 0 3 2 1 8 7 6 5 4 3 2, पाँच हज़ार रुपये').utr?.value).toBe('403218765432');
    expect(x('पैसे कट गए UTR नंबर है 403218 765 432 5000 रुपए').utr?.value).toBe('403218765432'); // groups run into the amount
    expect(x('যে অ্যাকাউন্টে টাকা গেছে তার নম্বর 5 0 1 0 0 2 3 4 5 6 7 8 1 2').suspectAccount?.value).toBe('50100234567812');
    expect(x('ওর নম্বর নয় নয় আট আট সাত সাত ছয় ছয় পাঁচ পাঁচ').suspectPhone?.value).toBe('9988776655');
    expect(x('रेफ नो चार पाच सहा साथ आठ नौ शून्य एक डोन तीन चार पाच').utr?.value).toBe('456789012345'); // साथ = सात, डोन = दोन
    expect(x('அவன் நம்பர் ஒன்பது ஒன்பது எட்டு எட்டு ஏழு ஏழு ஆறு ஆறு ஐந்து ஐந்து').suspectPhone?.value).toBe('9988776655');
    expect(x('కాల్ వచ్చిన నంబర్ తుమ్మిది ఎనిమిది ఏడు ఆరు అయిదు నాలుగు మూడు రెండు ఒంటి గంటసున్నా').suspectPhone?.value).toBe('9876543210'); // ఒంటి గంట = 1
    expect(x('The number that called me was plus 91 70112 23344').suspectPhone?.value).toBe('7011223344');
  });
  it('false positives the harness caught', () => {
    expect(x('around 4,999 rupees').time).toBeUndefined();
    expect(x('Your ACXX 4321 has been debited via UPI. Not you? Call your bank.').amount).toBeUndefined(); // masked account
    expect(x('ರೆಕಾರ್ಡ್ ಮಾಡಿ ಈಗ ಬ್ಲ್ಯಾಕ್‌ಮೇಲ್ ಮಾಡುತ್ತಿದ್ದಾರೆ').time).toBeUndefined();
    expect(x('कस्टमर केयर का नंबर गूगल पे सर्च किया था').paymentApp).toBeUndefined();
    expect(x('दीड लाख रुपय गेले बंक आफ बडोदा खात').paymentApp).toBeUndefined(); // "bank of" is not "bank app"
    expect(x('पैसे पेटीएम से गए').paymentApp?.value).toBe('Paytm');
    expect(x('no, the bank was HDFC not SBI', { preferLast: true }).bank?.value).toBe('HDFC Bank');
    expect(x('பேங்க் தப்பு SBI إல்லா HDFC', { preferLast: true }).bank?.value).toBe('HDFC Bank'); // garbled negator: last name wins
  });
});

describe('round 30 (large-v3 dev transcripts)', () => {
  const x = (t: string, o = {}) => extractFields(t, { now: NOW, ...o });
  it('spellings and split words', () => {
    expect(x('एक आदमी ने बोला के वाईसी अपडेट करो').scamType?.value).toBe('fake_kyc');
    expect(x('आई-सी-ाई-सी-ाई बैंक के कस्टमर केयर').bank?.value).toBe('ICICI Bank'); // hyphen-spelled, orphan vowel sign
    expect(x('दो-तीन हज़ार रुपये गए').amount?.value).not.toBe(23000); // a two-part range is not an acronym
    expect(x('நான் கூபுள் பே மூலமா 12,500 ரூபாய் அனுப்பிட்டேன்').paymentApp?.value).toBe('Google Pay');
    expect(x('10 நிமிணங்களுக்கு முன்பு').time).toBeDefined();
    expect(x('माझा अकाउंट मदून 20,000 रूपीज देविट जाले').amount?.value).toBe(20000);
    expect(x('ನಿಮ್ಮ ಖಾತೆಯಿಂದ 5000 ಡೆಬಿಟ್ ಆಗಿದೆ').amount?.value).toBe(5000);
  });
  it('IDs', () => {
    expect(x('UPI ID Rahul.kyc at ybl.ki').suspectUpi?.value).toBe('rahul.kyc@ybl'); // Telugu "ki" glued on
    expect(x('mail me at rahul@gmail.com').suspectUpi).toBeUndefined();
    expect(x('रेफ नो सहा 12345789012').utr?.value).toBe('612345789012');
    expect(x('रेफ नो सहा 1234578901 दो').utr?.value).toBe('612345789012');
    expect(x('नंबर सहा 1234578901').suspectPhone).toBeUndefined(); // no reference word: not joined
    expect(x('అకాంట్ నంబర్ 5.00.1.00.2.3.4.5.6.7.8.1.2.').time).toBeUndefined(); // dotted read-out, not 5:00
    expect(x('कल शाम 7.30 बजे पैसे गए').time).toBeDefined();
  });
});

describe('round 31 (large-v3 dev transcripts)', () => {
  const x = (t: string, o = {}) => extractFields(t, { now: NOW, ...o });
  it('time words', () => {
    expect(x('ಅರ್ಧಗಂಟೆ ಹಿಂದೆ').time?.value).toBe(x('ಅರ್ಧ ಗಂಟೆ ಹಿಂದೆ').time?.value); // glued half-hour
    expect(x('ನಿನ್ನೆ ಸಂಜಿ ಏಳು ಗಂಟಗೆ').time?.value).toBe(x('ನಿನ್ನೆ ಸಂಜೆ ಏಳು ಗಂಟೆಗೆ').time?.value);
    expect(x('আজ সকাল দস্টায়').time?.value).toBe(x('আজ সকাল দশটায়').time?.value); // virama left on the stem
    expect(x('গতকাল সুন্ধা সাত্তায়').time?.value).toBe(x('গতকাল সন্ধ্যা সাতটায়').time?.value);
  });
  it('a lost-digit phone number in a correction is not an amount', () => {
    expect(parseCorrection('NOMOR BHUL 981112233', { now: NOW })).toBeNull();
    expect(parseCorrection('15,00,000', { now: NOW })?.value).toBe(1500000);
  });
});

describe('round 32 (hour-and-minute phrases)', () => {
  const x = (t: string, o = {}) => extractFields(t, { now: NOW, ...o });
  const at = (t: string) => new Date(x(t).time!.value).getTime();
  const ist = (d: string) => new Date(d + '+05:30').getTime();
  it('clock and duration', () => {
    expect(at('कल रात 9 बजकर 30 मिनट पर पैसे गए')).toBe(ist('2026-11-20T21:30:00'));
    expect(x('कल रात 9 बजकर 30 मिनट पर पैसे गए').amount).toBeUndefined();
    expect(x('कल रात 9:30 पर पैसे गए').amount).toBeUndefined(); // a clock time is not ₹30
    expect(at('நேற்று இரவு 9 மணி 30 நிமிடம் மணிக்கு')).toBe(ist('2026-11-20T21:30:00'));
    expect(at('மூன்று மணி நேரம் 30 நிமிடம் முன்னாடி')).toBe(ist('2026-11-21T08:30:00'));
    expect(at('2 hours 30 minutes ago')).toBe(ist('2026-11-21T09:30:00'));
    expect(x('1.00 1.00 2.00 3.00 3.00 4.00').time).toBeUndefined(); // a digit read-out
  });
  it('KYC in Kannada letters', () => {
    expect(x('ಕೇವ ಆಯಸಿ ಅಪ್ಡೇಟ್ ಮಾಡಿ').scamType?.value).toBe('fake_kyc');
  });
  // round 65: KYC as the recognisers mishear it (each spelling recurs on two or more voices)
  it('KYC misheard', () => {
    expect(x('ಒಬ್ಬರು ಕೆವಾಯಿಸಿ ಅಪ್ಡೇಟ್ ಮಾಡಲು ಹೇಳಿದರು').scamType?.value).toBe('fake_kyc');
    expect(x('बंकेतून बोलतोए के वायसी केलन आहीतर खातम बंद').scamType?.value).toBe('fake_kyc');
    expect(x('ek aasaani ke vaayisi update karaaya saangit len').scamType?.value).toBe('fake_kyc');
    expect(x('Kewa Aisi Update Cheyalani Kaal Vachindi').scamType?.value).toBe('fake_kyc');
    expect(x('ek aadmi ne bola ki VC update karo').scamType?.value).toBe('fake_kyc');
    expect(x('KVIC అప్డేట్ చేయాలని కాల్ వచ్చింది').scamType?.value).toBe('fake_kyc');
    expect(x('Kick Update নাম করে ফোন এশে ছিলো').scamType?.value).toBe('fake_kyc');
    expect(x('ব্যাংক থেকে বলছি কিক না করলে একাউন্ট বন্ধ হয়ে যাবে').scamType?.value).toBe('fake_kyc');
    expect(x('খিক অআপডেটের নাম করে ফোন এসেছিল').scamType?.value).toBe('fake_kyc');
    // not KYC: "if not fixed", "some update", and a UPI ID read out letter by letter
    expect(x('ঠিক না করলে টাকা ফেরত হবে না').scamType).toBeUndefined();
    expect(x('कुछ अपडेट करना है').scamType).toBeUndefined();
    expect(x('யூபிஐ ஐடி ராகுல் டாட் கே வாசி அட் வாய்பியல் க்கு எட்டாயிரம் ரூபாய் அனுப்பினேன்').scamType).toBeUndefined();
  });
});

describe('round 34 (Hinglish as the in-page Hindi Whisper writes it)', () => {
  const x = (t: string, o = {}) => extractFields(t, { now: NOW, ...o });
  it('numbers and read-outs', () => {
    expect(x('mere HDFC account se do laakh rupe nikaal lie').amount?.value).toBe(200000);
    expect(x('Dedh laakh rupe gae hain').amount?.value).toBe(150000);
    expect(x('Uska number saat shoony ek ek do do tin tin chaar chaar.').suspectPhone?.value).toBe('7011223344');
    expect(x('UTR number hai chaar paanch chhah saat aath nau shoony ek do tin chaar paanch').utr?.value).toBe('456789012345');
    expect(x('tis hazaar rupe cut gae access bank se').bank?.value).toBe('Axis Bank');
  });
  it('skip', () => {
    expect(detectIntent('Pata nahin chhodo.')).toBe('skip');
  });
});

describe('round 35 (read-outs as the in-page Hinglish Whisper writes English)', () => {
  const x = (t: string, o = {}) => extractFields(t, { now: NOW, ...o });
  it('a clock-looking group inside a read-out is digits, not a time', () => {
    expect(x('The reference number is 06:01 to 34567 890.').time).toBeUndefined();
    expect(x('UPI refer number 45678 08:01 2 345. Not you, call your bank.').time).toBeUndefined();
    expect(x('This happened yesterday at 7:30 pm.').time).toBeDefined();
  });
  it('double / triple digits', () => {
    expect(x('his number is 98765 double 4 3 2 1').suspectPhone?.value).toBe('9876544321');
    expect(x('his number is nine eight seven six five double four three two one').suspectPhone?.value).toBe('9876544321');
  });
  it('spellings', () => {
    expect(x('Do laakh paanchas hazaar rupe invest karvae').amount?.value).toBe(250000);
    expect(x('I lost 47000 rupees from my quote account').bank?.value).toBe('Kotak Mahindra Bank');
  });
});

describe('round 36 (romanised Marathi, as the in-page model writes it)', () => {
  const x = (t: string, o = {}) => extractFields(t, { now: NOW, ...o });
  const hhmm = (iso?: string) => (iso ? new Date(iso).toTimeString().slice(0, 5) : '');
  it('amounts', () => {
    expect(x('Mag HDFC khaate tum don laakh rupe kaadle').amount?.value).toBe(200000);
    expect(x('Din laakh roope gale').amount?.value).toBe(150000); // दीड लाख
    expect(x('Aditi hazaar rupe gele').amount?.value).toBe(2500); // अडीच हजार
    expect(x('saha hazaar rupe gale').amount?.value).toBe(6000);
    expect(x('I sat at the bank din for an hour').amount).toBeUndefined(); // din alone is not 1.5
  });
  it('times', () => {
    expect(hhmm(x('Kaal sandhyaakaari saat vaajata phone aala').time?.value)).toBe('19:00');
    expect(hhmm(x('Kaal raatri saadhe nau vaajastha').time?.value)).toBe('21:30');
    expect(x('Pandrah minutean poorvi').time).toBeDefined();
    expect(x('tin divsaan poorvi').time).toBeDefined();
  });
  it('read-out and skip', () => {
    expect(x('Tyaacha number saat shoony ek ek don don tin tin chaar chaar.').suspectPhone?.value).toBe('7011223344');
    expect(detectIntent('maahit naahi')).toBe('skip');
  });
});

describe('round 37 (English false times, plain money words, padded read-outs)', () => {
  const x = (t: string, o = {}) => extractFields(t, { now: NOW, ...o });
  it('"I am" / "amount" / "rate" are not times', () => {
    expect(x('I am very scared').time).toBeUndefined();
    expect(x('the amount was 5000 on Amazon').time).toBeUndefined();
    expect(x('he said the rate is low').time).toBeUndefined();
    expect(x('yesterday at 9 am he called').time).toBeDefined();
  });
  it('"right now", "abhi tak", "abhi bhi" are the present, not when it happened', () => {
    expect(x('My husband is not at home right now').time).toBeUndefined();
    expect(x('abhi tak paise wapas nahi aaye').time).toBeUndefined();
    expect(x('वो अभी भी फोन कर रहा है').time).toBeUndefined();
    expect(x('abhi abhi paanch hazaar kat gaye').time).toBeDefined();
    expect(x('it happened just now').time).toBeDefined();
  });
  it('a number before "hours" / "days" counts them; "about 1 lakh" is money, not a clock time', () => {
    const a = x('Someone called pretending to be from SBI and I lost Rs 12,500 about 2 hours ago');
    expect(a.amount?.value).toBe(12500);
    expect(new Date(a.time!.value).getTime()).toBe(NOW.getTime() - 2 * 3600e3);
    expect(x('lost Rs 12,500 two hours ago').amount?.value).toBe(12500);
    expect(x('Money was stolen, about one lakh twenty thousand, two days ago').amount?.value).toBe(120000);
    expect(x('about 1 lakh 20 thousand was stolen').time).toBeUndefined();
    expect(x('I got a call yesterday evening around 6').time).toBeDefined();
    expect(x('After I told him, 4,500 was gone from my Canara Bank account').amount?.value).toBe(4500);
  });
  it('fees and penalties are money', () => {
    expect(x('Teen din pehle job ke naam pe 5000 registration fees li').amount?.value).toBe(5000);
    expect(x('तीन दिन पहले नौकरी के नाम पे 5000 रजिस्ट्रेशन फीस ली').amount?.value).toBe(5000);
  });
  it('"amount", "took", "stole" mark money, but not an OTP', () => {
    expect(x('the amount was 5000').amount?.value).toBe(5000);
    expect(x('he took 5000 from me').amount?.value).toBe(5000);
    expect(x('he took my OTP 4567').amount).toBeUndefined();
  });
  it('a padded clock group in a read-out loses its 0; split letters name the bank', () => {
    expect(x('I sent money to account number 05:01 00234567812 around 4000 rupees.').suspectAccount?.value).toBe('50100234567812');
    expect(x('bis hazaar roopij debit jha le ICI C I bank').bank?.value).toBe('ICICI Bank');
    expect(x('I sent it to a b i account').bank).toBeUndefined();
  });
});

describe('round 39 (typed Marathi and quarter amounts)', () => {
  const x = (t: string) => extractFields(t, { now: NOW, lang: 'mr-IN' } as never);
  it('Marathi spellings of banks', () => {
    expect(x('माझ्या एसबीआय खात्यातून दहा हजार रुपये कापले गेले').bank?.value).toBe('State Bank of India (SBI)');
    expect(x('माझ्या आयसीआयसीआय बँक खात्यातून पैसे गेले').bank?.value).toBe('ICICI Bank');
    expect(x('माझ्या बाबांच्या खात्यातून दीड लाख रुपये गेले, बँक ऑफ महाराष्ट्र आहे').bank?.value).toBe('Bank of Maharashtra');
    expect(x('I live in Maharashtra and 5000 was debited').bank).toBeUndefined();
  });
  it('quarters, halves and Marathi hundreds', () => {
    expect(x('सवा लाख रुपये कट गए').amount?.value).toBe(125000);
    expect(x('पावणे दोन लाख रुपये गेले').amount?.value).toBe(175000);
    expect(x('साडेतीन लाख काढून घेतले').amount?.value).toBe(350000);
    expect(x('माझ्या फोनपे वरून तीन हजार पाचशे गेले').amount?.value).toBe(3500);
    expect(extractFields('সোয়া লাখ টাকা কেটে নিয়েছে', { now: NOW, lang: 'bn-IN' } as never).amount?.value).toBe(125000);
  });
});

describe('round 40 (dates and weekdays as answers)', () => {
  const FRI = new Date('2026-11-27T15:00:00+05:30');
  const day = (t: string, hint?: string) => {
    const v = extractFields(t, { now: FRI, lang: 'en-IN', ...(hint ? { hint } : {}) } as never).time?.value;
    return v ? new Date(v).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : undefined;
  };
  it('weekdays and calendar dates, always in the past', () => {
    expect(day('on Monday', 'time')).toBe('2026-11-23');
    expect(day('last Friday', 'time')).toBe('2026-11-20');
    expect(day('25th November', 'time')).toBe('2026-11-25');
    expect(day('25/11', 'time')).toBe('2026-11-25');
    expect(day('on 2nd December', 'time')).toBe('2025-12-02');
    expect(day('25 नवंबर को शाम 7 बजे', 'time')).toBe('2026-11-25');
    expect(day('On 25th November I lost 5000 rupees from my SBI account')).toBe('2026-11-25');
    expect(day('25 तारीख को', 'time')).toBe('2026-11-25');
    expect(day('28 tarikh ko shaam ko', 'time')).toBe('2026-10-28');
    expect(day('pichhle somvar', 'time')).toBe('2026-11-23');
  });
  it('fractions, ranges and "may be" are not dates', () => {
    expect(day('I lost 2 may be 3 thousand rupees')).toBeUndefined();
    expect(day('it took 10/12 minutes')).toBeUndefined();
    expect(day('5000 rupees, 1/2 of my salary')).toBeUndefined();
  });
});

describe('round 41 (romanised Marathi from the in-page model, only when speaking Marathi)', () => {
  const mr = (t: string) => extractFields(t, { now: NOW, lang: 'mr-IN' });
  it('reads Marathi spellings', () => {
    expect(mr('UPI reference number chaar shoony tin don ek aath saat saahab paanch chaar tin don').utr?.value).toBe('403218765432');
    expect(mr('Chaar hazaar nau se navaayant nau.').amount?.value).toBe(4999);
    expect(mr('Manje, kal doopaari adhik vaajata phone par varun don hazaar sahaashay rupe ke lie.').paymentApp?.value).toBe('PhonePe');
  });
  it('leaves Hindi alone', () => {
    expect(extractFields('saahab, paanch se zyada log the', { now: NOW, lang: 'hi-IN' }).amount).toBeUndefined();
    expect(extractFields('mera phone par varun se baat hui', { now: NOW, lang: 'hi-IN' }).paymentApp).toBeUndefined();
  });
});

describe('round 42 (UPI IDs and read-outs as Whisper writes them)', () => {
  const x = (t: string) => extractFields(t, { now: NOW, lang: 'en-IN' });
  it('handles said aloud, digits written as a time, "two" written "to"', () => {
    expect(x('It was fraud dot pay at Vibyal.').suspectUpi?.value).toBe('fraud.pay@ybl');
    expect(x('The UPI ID was sharma 01:23 at Paytm. I sent in 3500.').suspectUpi?.value).toBe('sharma123@paytm');
    expect(x('The reference number is 06:01 to 34567 890.').utr?.value).toBe('601234567890');
  });
  it('a sum paid at an app is money, not an ID', () => {
    const r = x('my name is priya and I paid 2000 at paytm');
    expect(r.suspectUpi).toBeUndefined();
    expect(r.amount?.value).toBe(2000);
    expect(x('I paid rahul 9876543210 at ybl').suspectUpi?.value).toBe('9876543210@ybl');
    expect(x('Kal dophar karib dhai baje phone par se chhabbis sau rupe gae.').paymentApp?.value).toBe('PhonePe');
    expect(x('maine phone pe baat ki').paymentApp).toBeUndefined();
  });
});

describe('round 44-45 (Tamil compounds, corrections after the amount)', () => {
  const x = (t: string, lang?: string) => extractFields(t, { now: NOW, lang });
  it('Tamil spoken thousands', () => {
    expect(x('ஐந்தாயிரம் ரூபாய் போய்விட்டது', 'ta-IN').amount?.value).toBe(5000);
    expect(x('நான்காயிரம் ரூபாய் போச்சு', 'ta-IN').amount?.value).toBe(4000);
  });
  it('the value after "no no" replaces the money said before it', () => {
    expect(x('दीड लाख रुपये गेले, नाही नाही, अडीच लाख', 'mr-IN').amount?.value).toBe(250000);
    expect(x('5000 gaye nahi nahi 6000').amount?.value).toBe(6000);
    expect(x('5000 rupaye gaye, paise wapas nahi aaye, 10 minute pehle').amount?.value).toBe(5000);
    // "Ref No." is "number", not a correction
    expect(x('The SMS says 15,000 rupees debited from ACXX 4321, UPI Ref No. 4321-7890-5612.').amount?.value).toBe(15000);
  });
});

describe('round 49 (crore in Latin script, decimals read out, robustness audio)', () => {
  const x = (t: string, lang?: string) => extractFields(t, { now: NOW, lang });
  it('karod / dedh karod / 1 point to laakh', () => {
    expect(x('Do karod pachaas laakh rupe chale gae.').amount?.value).toBe(25000000);
    expect(x('Dedh karod rupe ka fraud hua.').amount?.value).toBe(15000000);
    expect(x('I lost 1 point to laakh rupees from my ICICI account.').amount?.value).toBe(120000);
    expect(x('he said it is 2 point 5 percent').amount).toBeUndefined();
  });
  it('access account = Axis, through phone par = PhonePe, Marathi na hi / adhik laakh', () => {
    expect(x('rupees was debited from my access account').bank?.value).toBe('Axis Bank');
    expect(x('Tin hazaar rupees gae through phone par.').paymentApp?.value).toBe('PhonePe');
    expect(x('Dedh laakh roope ke lie na hi, na hi, adhik laakh.', 'mr-IN').amount?.value).toBe(250000);
  });
});

describe('round 50 (Bengali as the in-page model spells numbers)', () => {
  const x = (t: string) => extractFields(t, { now: NOW, lang: 'bn-IN' });
  it('নৈশ্য / নিরানবই / দেডলাক / হাজা', () => {
    expect(x('স্ক্যান করতেই চার হাজার নৈশ্য নিরানবই টাকা কেটে গেল').amount?.value).toBe(4999);
    expect(x('দেডলাক টাকা চলে গেছে').amount?.value).toBe(150000);
    expect(parseCorrection('টাকার পরিমাণ ভুল ছয় হাজা ছিল', { now: NOW, lang: 'bn-IN' })).toMatchObject({ field: 'amount', value: 6000 });
    expect(x('এক হাজার দূষো টাকা').amount?.value).toBe(1200);
  });
});

describe('round 53-54 (Indian-English numbers and clock phrasing)', () => {
  const x = (t: string) => extractFields(t, { now: NOW });
  it('lakh phrasing, pairs, grand', () => {
    expect(x('one point five lakh rupees').amount?.value).toBe(150000);
    expect(x('one and a half lakh rupees debited').amount?.value).toBe(150000);
    expect(x('a lakh and a half was taken').amount?.value).toBe(150000);
    expect(x('two and a half thousand rupees went').amount?.value).toBe(2500);
    expect(x('nineteen ninety nine rupees').amount?.value).toBe(1999);
    expect(x('5 grand went from my account').amount?.value).toBe(5000);
    expect(x('in nineteen ninety nine I opened the account').amount).toBeUndefined();
    expect(x('it was two and a half hours ago').amount).toBeUndefined();
  });
  it('clock phrasing and "not" in corrections', () => {
    const t = (s: string) => new Date(x(s).time!.value).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
    expect(t('yesterday at 7 30 pm')).toBe('19:30');
    expect(t('yesterday at half past nine in the evening')).toBe('21:30');
    expect(t('the call came at quarter to eight in the morning')).toBe('07:45');
    expect(parseCorrection('no, it was fifteen hundred, not five hundred', { now: NOW })).toMatchObject({ field: 'amount', value: 1500 });
    expect(parseCorrection('no, the bank was HDFC not SBI')).toMatchObject({ field: 'bank', value: 'HDFC Bank' });
  });
});

describe('round 55-56 (English amounts as the recogniser writes digits)', () => {
  const x = (t: string) => extractFields(t, { now: NOW });
  it('digit groups and ordinals before rupees / thousand', () => {
    expect(x('18 250 rupees were debated from my union bank account').amount?.value).toBe(18250);
    expect(x('I paid 19 99 rupees for a fake delivery fee').amount?.value).toBe(1999);
    expect(x('Twelfth thousand 900.').amount?.value).toBe(12900);
    expect(x('About a lot and a half was taken').amount?.value).toBe(150000);
    expect(x('8400 rupees were taken from my quota account').bank?.value).toBe('Kotak Mahindra Bank');
  });
});

describe('round 57 (a 12-digit UTR whose last group is written as a time)', () => {
  const x = (t: string) => extractFields(t, { now: NOW, lang: 'en-IN' });
  it('keeps the leading zero only when it completes a 12-digit run', () => {
    expect(x('UTR 67 23 4589 01:23').utr?.value).toBe('672345890123');
    expect(x('The reference number is 06:01 to 34567 890.').utr?.value).toBe('601234567890');
  });
});

describe('round 58 (Indic shapes from the unseen-voice analysis half)', () => {
  it('Telugu "ఒంటి గంట" between digit words is the digit 1, not one o\'clock', () => {
    const r = extractFields('కాల్ వచ్చిన నంబర్ తొమ్మిది ఎనిమిది ఏడు ఆరు ఐదు నాలుగు మూడు రెండు ఒంటి గంటలు సున్నా బ్యాంకు నుండి', { now: NOW, lang: 'te-IN' });
    expect(r.suspectPhone?.value).toBe('9876543210');
  });
  it('Bengali "ব্যাং" is the word for bank; অটিপি is OTP', () => {
    expect(extractFields('নয়হাজার টাকা কেটে গেল, ইন্ডিয়ান ব্যাং।', { now: NOW, lang: 'bn-IN' }).bank?.value).toBe('Indian Bank');
    expect(extractFields('ছয় হাজার টাকা কেটেছে অটিপি বলে দিয়েছিলাম', { now: NOW, lang: 'bn-IN' }).scamType?.value).toBe('otp_shared');
  });
});

describe('pinned: corrections in Tamil, Marathi and English (behaviour as shipped)', () => {
  const c = (t: string, lang: string) => parseCorrection(t, { now: NOW, lang });
  it('the value after the rejected one wins', () => {
    expect(c('இல்லை, ஐந்தாயிரம் இல்லை, எட்டாயிரம்', 'ta-IN')).toMatchObject({ field: 'amount', value: 8000 });
    expect(c('नाही, तीन हजार नाही, तेरा हजार', 'mr-IN')).toMatchObject({ field: 'amount', value: 13000 });
    expect(c('sorry, not 3000, it was 13000', 'en-IN')).toMatchObject({ field: 'amount', value: 13000 });
  });
  it('bank and time corrections', () => {
    expect(c('இல்லை, பேங்க் தப்பு, கனரா பேங்க்', 'ta-IN')).toMatchObject({ field: 'bank', value: 'Canara Bank' });
    expect(c('नाही, बँक चुकीची आहे, ॲक्सिस बँक होती', 'mr-IN')).toMatchObject({ field: 'bank', value: 'Axis Bank' });
    expect(new Date(c('no, the time was today at 9 15 am', 'en-IN')?.value as string).getTime()).toBe(new Date('2026-11-21T09:15:00+05:30').getTime());
  });
});

describe('a report time is never in the future, at any clock (rounds 59-62)', () => {
  const phrases = ['3 baje', 'shaam 7 baje', 'aaj shaam 7 baje', 'aaj 3 baje', 'आज रात 10 बजे', 'today at 5 pm', 'at 12:20', 'aaj subah 11 baje', 'this afternoon', 'at 11:30', 'the time was today at 7 pm',
    'today evening', 'today in the evening my money went', 'aaj shaam', 'आज रात', 'this evening', 'aaj dopahar', 'today night'];
  for (const clock of ['07:00', '10:00', '11:59', '12:01', '23:50', '00:10']) {
    it(`said at ${clock}`, () => {
      const now = new Date(`2026-11-21T${clock}:00+05:30`);
      for (const t of phrases) for (const lang of ['en-IN', 'hi-IN']) {
        const v = extractFields(t, { now, lang }).time?.value;
        if (v) expect(new Date(v as string).getTime(), `${lang} "${t}" at ${clock}`).toBeLessThanOrEqual(now.getTime());
        const c = parseCorrection('no, ' + t, { now, lang });
        if (c?.field === 'time') expect(new Date(c.value as string).getTime(), `correction ${lang} "${t}" at ${clock}`).toBeLessThanOrEqual(now.getTime());
      }
    });
  }
});

describe('round 63: "today" + a time still ahead keeps today, uses now and is flagged', () => {
  const ten = new Date('2026-11-21T10:00:00+05:30');
  it('the field carries a note; with no day said it is yesterday and unflagged', () => {
    const t = extractFields('aaj shaam 7 baje 5000 rupaye gaye', { now: ten, lang: 'hi-IN' }).time!;
    expect(new Date(t.value).getTime()).toBe(ten.getTime());
    expect(t.note).toBe('7:00 pm today');
    expect(t.confidence).toBeLessThan(0.6);
    expect(extractFields('today in the evening my money went', { now: new Date('2026-11-21T07:00:00+05:30'), lang: 'en-IN' }).time?.note).toBe('this evening');
    const y = extractFields('shaam 7 baje 5000 rupaye gaye', { now: ten, lang: 'hi-IN' }).time!;
    expect(y.note).toBeUndefined();
    expect(new Date(y.value).getTime()).toBe(new Date('2026-11-20T19:00:00+05:30').getTime());
  });
  it('the note reaches the report field, and a corrected time clears it', () => {
    const ext = extractFields('aaj shaam 7 baje 5000 rupaye gaye', { now: ten, lang: 'hi-IN' });
    const { fields } = mergeExtraction({}, ext, { source: 'voice', mode: 'story' } as Parameters<typeof mergeExtraction>[2]);
    expect(fields.time?.note).toBe('7:00 pm today');
    const fixed = mergeExtraction(fields, { time: { value: new Date('2026-11-21T09:00:00+05:30').toISOString(), confidence: 1 } }, { source: 'edited', mode: 'answer', overwrite: ['time'] } as Parameters<typeof mergeExtraction>[2]);
    expect(fixed.fields.time?.note).toBeUndefined();
  });
});

describe('dev set 4, half A spellings (round 70)', () => {
  const ext = (t: string, lang?: 'hi-IN' | 'bn-IN' | 'ta-IN') => extractFields(t, { now: NOW, lang });
  it('Paytm and PhonePe as the recogniser spells them', () => {
    expect(ext('अब तक 15,000 रुपे दे चुका हूं पेटीम से').paymentApp?.value).toBe('Paytm');
    expect(ext('पंद्रहजार रुपे दे चुका हूँ पेटीयम से').paymentApp?.value).toBe('Paytm');
    expect(ext('পেটিয়ম দিয়ে পনেরো হাজার টাকা দিয়ে দিয়েছি', 'bn-IN').paymentApp?.value).toBe('Paytm');
    expect(ext('আমার স্টেট ব্যাংক থেকে 3,500 টাকা চলে গেছে, ফন পে দিয়ে', 'bn-IN').paymentApp?.value).toBe('PhonePe');
  });
  it('Tamil minutes with an s sound', () => {
    const t = ext('80000 ரூபாய் அனுப்பினேன் 20 நிமிசத்துக்கு முன்னாடி', 'ta-IN').time?.value;
    expect(t && (NOW.getTime() - new Date(t).getTime()) / 60000).toBe(20);
  });
  it('"SBI ka" glued as SBiK', () => {
    expect(ext('Das minute pelie ka admin nebola. SBiK account hai.').bank?.value).toBe('State Bank of India (SBI)');
  });
});

describe('dev set 4, Marathi in the page (round 71)', () => {
  it('a comma before "hazaar" does not split the amount from its digit', () => {
    const e = extractFields('UPI reference number chaar shoony tin, do ek aath, saat, chhah, paanch, chaar, tin, do, paanch, hazaar rupe gaye', { now: NOW, lang: 'mr-IN' });
    expect([e.amount?.value, e.utr?.value]).toEqual([5000, '403218765432']);
  });
  it('two bare digits after the thousands: unsure, so the app asks', () => {
    const a = extractFields('me Google par varun baarah hazaar paanch chhah rupe gele', { now: NOW, lang: 'mr-IN' }).amount;
    expect(a?.confidence).toBeLessThan(0.5);
    const ok = extractFields('baarah hazaar paanch sau rupe gele', { now: NOW }).amount;
    expect([ok?.value, (ok?.confidence ?? 0) >= 0.5]).toEqual([12500, true]); // a readable tail stays sure
  });
});

describe('in-page Hinglish model hears केनरा as "kendr(a) bank" (round 72)', () => {
  it('maps it to Canara Bank', () => {
    expect(extractFields('Dhai hazaar rupe kate aadha ghanta pahle kendr Bank.', { now: NOW }).bank?.value).toBe('Canara Bank');
    expect(extractFields('dhai hazaar rupaye kate kendra bank se', { now: NOW }).bank?.value).toBe('Canara Bank');
  });
});

describe('dev set 4 half A, in-page spellings (round 72)', () => {
  const e = (t: string, lang: 'mr-IN' | 'bn-IN' | 'te-IN' | 'kn-IN' | 'ta-IN') => extractFields(t, { now: NOW, lang });
  it('customer care as the in-page models write it', () => {
    expect(e('আমার এক কাউন থেকে টাকা ডিবেট হয়ে গেছে, এক ঘন্টা আগে ক্ষস্টমার খেয়ার এ ফোন করেছিলাম', 'bn-IN').scamType?.value).toBe('fake_customer_care');
    expect(e('ఐసిఐసిఐ బ్యాంక్ ఒక గంట క్రితం కస్టమర్ కి కాల్ చేశాను', 'te-IN').scamType?.value).toBe('fake_customer_care');
    expect(e('ಒಂದು ಗಂಟೆ ಹಿಂದೆ ಕಸ್ತಮಕ್ಕೆಯಾಗಿ ಕಾಲ್ ಮಾಡಿದೆ', 'kn-IN').scamType?.value).toBe('fake_customer_care');
    expect(e('ஒரு மணி நேரத்துக்கு முன்னாடி கஷ்டமா கேக்க கால் பண்ணேன்', 'ta-IN').scamType?.value).toBe('fake_customer_care');
    expect(e('ICICI bank ektaasa poorvi customer kela phone kaila hota', 'mr-IN').scamType?.value).toBe('fake_customer_care');
  });
  it('blackmail, Google Pay, Paytm and Tamil twelve', () => {
    expect(e('రికార్డు చేసి ఇప్పుడు బ్లాక్ మెయిల్ చేస్తున్నారు', 'te-IN').scamType?.value).toBe('sextortion');
    expect(e('ರೆಕಾರ ಮಾಡಿ ಈಗ ಬ್ಲ್ಯಾಕ್ ಮೇಲ್ ಮಾಡುತ್ತಿದ್ದಾರೆ', 'kn-IN').scamType?.value).toBe('sextortion');
    expect(e('রেকর্ড করে এখন ব্ল্যাকমিল করছে পেটিয়াম দিয়ে', 'bn-IN').paymentApp?.value).toBe('Paytm');
    expect(e('ನಾನು ಗೂಗಲ್ಪೆ ಮೂಲಕ ಹನ್ನೆರಡು ಸಾವಿರದ ಐನೂರು ರೂಪಾಯಿ ಕಳುಹಿಸಿದೆ', 'kn-IN').paymentApp?.value).toBe('Google Pay');
    expect(e('நான் கூகுள் பே மூலமா பன்னெண்டு ஆயிரத்து ஐநூறு ரூபாய் அனுப்பிட்டேன்', 'ta-IN').amount?.value).toBe(12500);
  });
});

describe('dev set 4 half A, numbers / time / bank (round 73)', () => {
  const e = (t: string, lang: 'hi-IN' | 'mr-IN' | 'bn-IN' | 'te-IN' | 'ta-IN') => extractFields(t, { now: NOW, lang });
  it('Tamil tens said as their own word before the thousands: நாற்பத்து ஏழாயிரம் = 47,000', () => {
    expect(e('நான் நாற்பத்து ஏழாயிரம் ரூபாய் போட்டுட்டேன்', 'ta-IN').amount?.value).toBe(47000);
    expect(e('இருபத்து ஐயாயிரம் ரூபாய் போச்சு', 'ta-IN').amount?.value).toBe(25000);
  });
  it('a read-out ID ending in a digit does not add into a glued "five thousand"', () => {
    const r = e('யூபிஐ நம்பர் நான்கு பூஜ்ஜியம் மூன்று இரண்டு ஒன்று எட்டு ஏழ் ஆறு ஐந்து நான்கு மூன்று இரண்டு ஐயாயிரம் ரூபாய் போச்சு', 'ta-IN');
    expect(r.amount?.value).toBe(5000);
    expect(r.utr?.value).toBe('403218765432');
  });
  it('rupees as ரூபிஸ் / రుపీస్, Bengali পনেরও = 15', () => {
    expect(e('இருபதாயிரம் ரூபிஸ் டெபிட் ஆயிடுச்சு', 'ta-IN').amount?.value).toBe(20000);
    expect(e('ఇరవై వేల రుపీస్ డెబిట్ అయిపోయాయి', 'te-IN').amount?.value).toBe(20000);
    expect(e('পেটিয়াম দিয়ে পনেরও হাজার টাকা দিয়ে দিয়েছি', 'bn-IN').amount?.value).toBe(15000);
  });
  it('half an hour / one hour ago glued (Bengali আতঘণটা, Marathi in Latin letters)', () => {
    const half = new Date(NOW.getTime() - 30 * 60000).toISOString();
    const hour = new Date(NOW.getTime() - 60 * 60000).toISOString();
    expect(e('আডাই হাজা টাকা কেটেছে আদঘনটা আগে কানাডা ব্যাংক', 'bn-IN').time?.value).toBe(half);
    expect(e('Adhik hazaar rupe ka play, artya taasaapurvi, knaara bank.', 'mr-IN').time?.value).toBe(half);
    expect(e('bis hazaar rupe debit jaale ICICI bank ekta sapur bhi customer kela phone kela', 'mr-IN').time?.value).toBe(hour);
  });
  it('ঘণটা (hour) is not Canara; "ICI bank" is ICICI', () => {
    expect(e('পাঠিয়ে দিলাম দুই ঘণটা আগে', 'bn-IN').bank).toBeUndefined();
    expect(e('ICI bank ke customer care ka number Google par search kiya tha', 'hi-IN').bank?.value).toBe('ICICI Bank');
  });
});

describe('dev set 4 half A (round 74)', () => {
  it('Tamil zero as பூச்சிய, Marathi "video call aala record", Kannada ಕಸ್ತಾನಕ್ಕೆ (customer care)', () => {
    expect(extractFields('யூபிஐ நம்பர் நான்கு பூச்சிய மூன்று இரண்டு ஒன்று எட்டு ஏழு ஆறு ஐந்து நான்கு மூன்று இரண்டு ஐயாயிரம் ரூபாய் போச்சு', { now: NOW, lang: 'ta-IN' }).utr?.value).toBe('403218765432');
    expect(extractFields('Ek video call aala record karoon aata balki mil karta hai. PTM varoorn pandrah hazaar rupe dile.', { now: NOW, lang: 'mr-IN' }).scamType?.value).toBe('sextortion');
    expect(extractFields('ಐಸಿಐಸಿಐ ಬ್ಯಾಂಕ್ ಒಂದು ಗಂಟೆ ಹಿಂದೆ ಕಸ್ತಾನಕ್ಕೆಗೆ ಕಾಲ್ ಮಾಡಿದೆ', { now: NOW, lang: 'kn-IN' }).scamType?.value).toBe('fake_customer_care');
  });
});

describe('dev set 5: new stories, written text (round 75)', () => {
  const e = (t: string, lang: 'hi-IN' | 'en-IN' | 'mr-IN' | 'ta-IN') => extractFields(t, { now: NOW, lang });
  it('Marathi 21-98 as words', () => {
    expect(e('एसबीआय खात्यातून सत्तावीस हजार रुपये गेले', 'mr-IN').amount?.value).toBe(27000);
    expect(e('पासष्ट हजार रुपये गेले', 'mr-IN').amount?.value).toBe(65000);
    expect(e('तेरा भाई पचास हज़ार रुपये ले गया', 'hi-IN').amount?.value).toBe(50000);
  });
  it('English hour in words next to a part of the day', () => {
    const at = (h: number, m: number, dayOff: number) => { const d = new Date(NOW); d.setDate(d.getDate() + dayOff); d.setHours(h, m, 0, 0); return d.toISOString(); };
    expect(e('Yesterday at six thirty in the evening a fake customer care agent took 22,750 rupees', 'en-IN').time?.value).toBe(at(18, 30, -1));
    expect(e('I scanned a QR code this morning at eight and lost one point two lakh rupees', 'en-IN').time?.value).toBe(at(8, 0, 0));
  });
  it('a bank caller plus a shared OTP is otp_shared; KYC / account-block calls stay fake_kyc', () => {
    expect(e('कल रात नौ बजे बैंक वाले का कॉल आया, मैंने OTP शेयर कर दिया', 'hi-IN').scamType?.value).toBe('otp_shared');
    expect(e('बैंक वाले ने केवाईसी अपडेट के लिए ओटीपी माँगा', 'hi-IN').scamType?.value).toBe('fake_kyc');
    expect(e('bank wala called, said account block ho jayega, OTP de diya', 'hi-IN').scamType?.value).toBe('fake_kyc');
  });
  it('video-call threats, Tamil இருபத்தஞ்சாயிரம் = 25,000', () => {
    expect(e('वीडियो कॉल पर रिकॉर्ड करके धमकी दे रहे हैं, मैंने फोनपे से नौ सौ निन्यानवे रुपये भेज दिए', 'hi-IN').scamType?.value).toBe('sextortion');
    const t = e('வீடியோ கால் ரெக்கார்ட் பண்ணி மிரட்டுறாங்க, பேடிஎம் மூலமா இருபத்தஞ்சாயிரம் ரூபாய் அனுப்பினேன்', 'ta-IN');
    expect(t.amount?.value).toBe(25000);
    expect(t.scamType?.value).toBe('sextortion');
  });
});

describe('dev set 5 half A, in-page spellings (round 76)', () => {
  const e = (t: string, lang: 'hi-IN' | 'en-IN' | 'mr-IN' | 'bn-IN' | 'ta-IN' | 'kn-IN') => extractFields(t, { now: NOW, lang });
  it('Bengali hundreds and lakh as the recogniser writes them', () => {
    expect(e('দশ মিনিট আগেই ফোন পে থেকে চারস্ব-পঞ্চাশ টাকার কেটে গেছে', 'bn-IN').amount?.value).toBe(450);
    expect(e('গোগোলপে দিয়ে আমার থেকে তিন হাজার দূশ টাকা ফেরোট নিল', 'bn-IN').amount?.value).toBe(3200);
    expect(e('আমি এসবিআই অ্যাকাউন্ট থেকে দুই লাগ চল্লিশ হাজার তাকা দিয়েছি', 'bn-IN').amount?.value).toBe(240000);
    expect(e('আজ সকাল এগারুটায় কিউআর কোট স্ক্যান করে প্রচাত্তর হাজার টাকা চলে গেছে', 'bn-IN').amount?.value).toBe(75000);
  });
  it('a lakh with an unreadable tail asks instead of writing 1 lakh', () => {
    expect(e('দুই লাখ চল্লি টাকা দিয়েছি', 'bn-IN').amount).toBeUndefined();
    expect(e('দুই লাখ টাকা দিয়েছি', 'bn-IN').amount?.value).toBe(200000);
  });
  it('Tamil ஒன்பதாயிரத்தி ஐநூறு, Kannada ಅಯ್ದು ನೂರು, Marathi "aisi hazaar" and "vaajas"', () => {
    expect(e('எஸ்பி அக்கவுண்ட் இருந்து ஒன்பதாயிரத்தி ஐநூறு ரூபாய் டெபிட் ஆயிருச்சு', 'ta-IN').amount?.value).toBe(9500);
    expect(e('ಪೇಟಿಯಂನಲ್ಲಿ ನಾಲ್ಕು ಸಾವಿರದ ಅಯ್ದು ನೂರು ರೂಪಾಯಿ ವಾಪಸ್ ತೆಗೆದುಕೊಂಡ', 'kn-IN').amount?.value).toBe(4500);
    expect(e('Meekotak khaate ya toon ek laakh aisi hazaar rupe bhar le.', 'mr-IN').amount?.value).toBe(180000);
    const nine = new Date(NOW); nine.setHours(9, 0, 0, 0);
    expect(e('Aaj sakaali nau vaajas ka QR code scan kela', 'mr-IN').time?.value).toBe(nine.toISOString());
  });
  it('Hinglish video-call threat, "excess account" = Axis, "phone paid" = PhonePe, Tamil கஸ்டமர் கே(னு)', () => {
    expect(e('Video call par record karke dhamki de rahe hain.', 'hi-IN').scamType?.value).toBe('sextortion');
    expect(e('mere excess account se athaarah hazaar paanch sau rupe debit ho gae.', 'hi-IN').bank?.value).toBe('Axis Bank');
    expect(e('so I returned 6400 rupees on phone paid 2 hours ago.', 'en-IN').paymentApp?.value).toBe('PhonePe');
    expect(e('நேத்து ராத்திரி எட்டு மணிக்கு கஸ்டமர் கேனு சொல்லி கால் பண்ணாங்க', 'ta-IN').scamType?.value).toBe('fake_customer_care');
  });
});

describe('dev set 5 half A (round 77)', () => {
  it('ಐಸಿಸಿಎ ಬ್ಯಾಂಕ್ = ICICI, Tamil பேடியன் = Paytm, Marathi "Meekotak" = मी कोटक', () => {
    expect(extractFields('ಕರೆ ಬಂತು ಐಸಿಸಿಎ ಬ್ಯಾಂಕ್ನಿಂದ ಹದಿನಾರು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು', { now: NOW, lang: 'kn-IN' }).bank?.value).toBe('ICICI Bank');
    expect(extractFields('பேடியன் மூலமா இருபத்தி அஞ்சாயிரம் ரூபாய் அனுப்பினேன்', { now: NOW, lang: 'ta-IN' }).paymentApp?.value).toBe('Paytm');
    expect(extractFields('Meekotak khaate ya toon ek laakh aisi hazaar rupe bhar le.', { now: NOW, lang: 'mr-IN' }).bank?.value).toBe('Kotak Mahindra Bank');
  });
});

describe('dev set 6: new plots, written text (round 78)', () => {
  const e = (t: string, lang: 'en-IN' | 'hi-IN' | 'bn-IN' | 'ta-IN') => extractFields(t, { now: NOW, lang });
  it('Bengali 21-99 as words', () => {
    expect(e('আমার ব্যাংক অফ বরোদা অ্যাকাউন্ট থেকে বাষট্টি হাজার টাকা চলে গেল', 'bn-IN').amount?.value).toBe(62000);
    expect(e('আটচল্লিশ হাজার টাকা কেটে গেছে', 'bn-IN').amount?.value).toBe(48000);
  });
  it('"and half an hour" is half an hour (আর folds like আধ)', () => {
    expect(e('ওরা একটা অ্যাপ ইনস্টল করাল আর আধ ঘণ্টা আগে টাকা কেটে গেল', 'bn-IN').time?.value).toBe(new Date(NOW.getTime() - 30 * 60000).toISOString());
  });
  it('"the day before yesterday in the afternoon" is two days back, not "a day before"', () => {
    const d = new Date(NOW); d.setDate(d.getDate() - 2); d.setHours(14, 0, 0, 0);
    expect(e('8,750 rupees went from my account the day before yesterday in the afternoon', 'en-IN').time?.value).toBe(d.toISOString());
  });
  it('part-time job in Indian scripts; Tamil 62,000 / 14,999 and தவறுதலா (by mistake)', () => {
    expect(e('व्हाट्सऐप पर वीडियो लाइक करने की पार्ट टाइम जॉब दी, फिर पैसे जमा करवाए', 'hi-IN').scamType?.value).toBe('investment_task');
    expect(e('என் பேங்க் ஆஃப் பரோடா அக்கவுண்ட்ல இருந்து அறுபத்திரண்டாயிரம் ரூபாய் போச்சு', 'ta-IN').amount?.value).toBe(62000);
    expect(e('பேடிஎம் மூலமா பதினாலாயிரத்து தொள்ளாயிரத்து தொண்ணூத்தொன்பது ரூபாய் போச்சு', 'ta-IN').amount?.value).toBe(14999);
    expect(e('ஒரு பொண்ணு கால் பண்ணி தவறுதலா என் போன்பே-க்கு ஐயாயிரம் ரூபாய் அனுப்பிட்டேன்னு சொன்னாங்க', 'ta-IN').scamType?.value).toBe('wrong_transfer');
  });
});

describe('dev set 6, in-page spellings (round 78)', () => {
  const e = (t: string, lang: 'mr-IN' | 'ta-IN') => extractFields(t, { now: NOW, lang });
  it('Marathi in Latin letters: pannaas, navvyaanav, parvaadh dubaari, aradhya taaza poorvi, chukun, mikaal … dhaabaajata, maajhaakotak', () => {
    const r1 = e('QR code paath vaala, parvaadh dubaari maajha khaatiyaatoon aath hazaar saat se pannaas rupe ke lie', 'mr-IN');
    expect(r1.amount?.value).toBe(8750);
    const d = new Date(NOW); d.setDate(d.getDate() - 2); d.setHours(14, 0, 0, 0);
    expect(r1.time?.value).toBe(d.toISOString());
    const r2 = e('aani aradhya taaza poorvi Paytm varun chaudah hazaar nau se navvyaanav rupe ke lie', 'mr-IN');
    expect(r2.amount?.value).toBe(14999);
    expect(r2.time?.value).toBe(new Date(NOW.getTime() - 30 * 60000).toISOString());
    const r3 = e('saangitle ki chukun maajha phone par var paanch hazaar rupe paath vaale, mikaal sakai dhaabaajata paise paath vaale.', 'mr-IN');
    expect(r3.scamType?.value).toBe('wrong_transfer');
    const ten = new Date(NOW); ten.setDate(ten.getDate() - 1); ten.setHours(10, 0, 0, 0);
    expect(r3.time?.value).toBe(ten.toISOString());
    expect(e('aani tin divsampur bhi maajhaakotak cardam dhoondh ek laakh pandrah hazaar rupe ke lie', 'mr-IN').bank?.value).toBe('Kotak Mahindra Bank');
  });
  it('Tamil ஒன்னு = 1 in a read-out ID, பேடி மூலம = Paytm', () => {
    expect(e('டிரான்சாக்ஷன் ஐடி மூன்று ஒன்னு நான்கு ஒன்னு ஐந்து ஒன்பது இரண்டு ஆறு ஐந்து மூன்று ஐந்து எட்டு', 'ta-IN').utr?.value).toBe('314159265358');
    expect(e('அரை மணி நேரத்துக்கு முன்னாடி பேடி மூலமா பதினாலாயிரம் ரூபாய்', 'ta-IN').paymentApp?.value).toBe('Paytm');
  });
});

describe('Tamil teens and -nine compounds before a thousand (round 78)', () => {
  it('பதினெட்டாயிரம் = 18,000, இருபத்தொன்பதாயிரம் = 29,000', () => {
    expect(extractFields('கனரா பேங்க்ல இருந்து பதினெட்டாயிரம் ரூபாய் போச்சு', { now: NOW, lang: 'ta-IN' }).amount?.value).toBe(18000);
    expect(extractFields('இருபத்தொன்பதாயிரம் ரூபாய் போச்சு', { now: NOW, lang: 'ta-IN' }).amount?.value).toBe(29000);
  });
});

describe('dev set 6, in-page spellings (round 79)', () => {
  const e = (t: string, lang: 'hi-IN' | 'en-IN' | 'bn-IN' | 'kn-IN') => extractFields(t, { now: NOW, lang });
  const dayBefore2pm = () => { const d = new Date(NOW); d.setDate(d.getDate() - 2); d.setHours(14, 0, 0, 0); return d.toISOString(); };
  it('a misheard bank name right before "card" (Kotak card)', () => {
    expect(e('তিন দিন আগে আমার কুটাক কার থেকে এক লাগ পনেরও হাজার তাকা চলে গেছে।', 'bn-IN').bank?.value).toBe('Kotak Mahindra Bank');
    expect(e('ಮೂರು ದಿನಗಳ ಹಿಂದೆ ನನ್ನ ಕೋಟಾ ಕಾರ್ನಿಂದ ಒಂದು ಲಕ್ಷ ಹದಿನೈದು ಸಾವಿರ ರೂಪಾಯಿಯಿತು', 'kn-IN').bank?.value).toBe('Kotak Mahindra Bank');
  });
  it('the day before yesterday as পর্শু / ಮುನ್ನೆ', () => {
    expect(e('স্ক্যান করতেই পর্শু দুপুরে আমার অ্যাকাউন থেকে', 'bn-IN').time?.value).toBe(dayBefore2pm());
    expect(e('ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ತಕ್ಷಣ ಮುನ್ನೆ ಮಧ್ಯಾಹ್ನ ಖಾತೆಯಿಂದ', 'kn-IN').time?.value).toBe(dayBefore2pm());
  });
  it('Bengali চৌদ্য হাজার নৌস্ব নিরানবই = 14,999; "paidam" = Paytm; "customer ke number" = customer care', () => {
    expect(e('আর আদ ঘণটা আগে পেটিয়াম থেকে চৌদ্য হাজার নৌস্ব নিরানবই টাকা', 'bn-IN').amount?.value).toBe(14999);
    expect(e('14999 rupees were taken through paidam half an hour ago', 'en-IN').paymentApp?.value).toBe('Paytm');
    expect(e('Google par customer ke number dhoondh kar call kiya. Unhonne ek app dalvaaya', 'hi-IN').scamType?.value).toBe('fake_customer_care');
  });
});

describe('dev set 6, in-page spellings (round 81)', () => {
  type L = 'hi-IN' | 'en-IN' | 'bn-IN' | 'kn-IN' | 'te-IN' | 'ta-IN' | 'mr-IN';
  const e = (t: string, lang: L) => extractFields(t, { now: NOW, lang });
  it('Kotak card: split name, dropped last vowel, card word glued on', () => {
    expect(e('tin din pahle mere ko tak card se ek laakh pandrah hazaar rupe chale gae', 'hi-IN').bank?.value).toBe('Kotak Mahindra Bank');
    expect(e('మూడు రోజుల క్రితం నా కోట కార్డు నుండి ఒక లక్ష పదిహేను వేల రూపాయలు పోయాయి', 'te-IN').bank?.value).toBe('Kotak Mahindra Bank');
    expect(e('ಮೂರು ದಿನಗಳ ಹಿಂದೆ ನನ್ನ ಕೋಟಕಾರನಿಂದ ಒಂದು ಲಕ್ಷ ಹದಿನೈದು ಸಾವಿರ ರೂಪಾಯಿಯಿತು', 'kn-IN').bank?.value).toBe('Kotak Mahindra Bank');
    expect(e('என் கூட்டக்கார்டிலிருந்து ஒரு லட்சத்து பதினைந்தாயிரம் ரூபாய்', 'ta-IN').bank?.value).toBe('Kotak Mahindra Bank');
    expect(e('ಸರ್ಕಾರ ಹಣ ಕೊಟ್ಟಿದೆ', 'kn-IN').bank).toBeUndefined();
  });
  it('liking videos is a task scam; sending the money back is a wrong transfer', () => {
    expect(e('On WhatsApp they gave me a first time job of liking videos', 'en-IN').scamType?.value).toBe('investment_task');
    expect(e('వాట్సప్లో వీడియోలు లైక్ చేసే పాటయం జాబిచ్చారు', 'te-IN').scamType?.value).toBe('investment_task');
    expect(e('ఐదు వేల రూపాయలు పంపానని చెప్పింది నేను నిన్న ఉదయం పది గంటలకు తిరిగి పంపేశాను', 'te-IN').scamType?.value).toBe('wrong_transfer');
  });
  it('Bengali বাঁচটি = 62, নোস্য = 900; Marathi pranaas = 50, navyaanv = 99; ಪೇಟೆ ಮೂಲಕ = via Paytm', () => {
    expect(e('আমার ব্যাংক অফ বরোদা অ্যাকাউন থেকে বাঁচটি হাজার তাকা চলে গেল।', 'bn-IN').amount?.value).toBe(62000);
    expect(e('পেটিয়াম থেকে চৌদ্য হাজার নোস্য নিরানবই তাকা কেটে গেল', 'bn-IN').amount?.value).toBe(14999);
    expect(e('maajha khaatiyaatoon aath hazaar saat se pranaas rupe', 'mr-IN').amount?.value).toBe(8750);
    expect(e('Paytm varun chaudah hazaar nau se navyaanv roope ke lie', 'mr-IN').amount?.value).toBe(14999);
    expect(e('ಅರ್ಧಗಂಟೆ ಹಿಂದೆ ಪೇಟೆ ಮೂಲಕ ಹದಿನಾಲ್ಕು ಸಾವಿರ ರೂಪಾಯಿ', 'kn-IN').paymentApp?.value).toBe('Paytm');
  });
});

describe('dev set 5, in-page spellings (round 82)', () => {
  type L = 'en-IN' | 'kn-IN' | 'ta-IN' | 'mr-IN';
  const e = (t: string, lang: L) => extractFields(t, { now: NOW, lang });
  it('"refund" inside a UPI ID is not a refund', () => {
    expect(e('The fraudsters UPI ID is priya dot refund at OXB. I sent him 1250 rupees.', 'en-IN').scamType).toBeUndefined();
    expect(e('He said he will refund at once', 'en-IN').scamType?.value).toBe('wrong_transfer');
  });
  it('a bank acronym before "account": ஐசிசி / எஸ்பி அக்கவுண்ட்', () => {
    expect(e('நான் ஐசிசி அக்கவுண்ட் இருந்து மூணு லட்சம் ரூபாய் போட்டேன்', 'ta-IN').bank?.value).toBe('ICICI Bank');
    expect(e('ஓடிபி சொந்ததம் எஸ்பி அக்கவுண்ட் இருந்து ஒன்பதாயிரத்தி ஐநூறு ரூபாய்', 'ta-IN').bank?.value).toBe('State Bank of India (SBI)');
    expect(e('என் அக்கவுண்ட் இருந்து பணம் போச்சு', 'ta-IN').bank).toBeUndefined();
  });
  it('payment apps heard as போன்றே / ಪೊನ್ತೆ / ಗೂಗಲ್ ತೆ before "via"', () => {
    expect(e('கியூர் கோர்ட் ஸ்கேன் பண்ணேன் போன்றே மூலமா நாலாயிரம் ரூபாய்', 'ta-IN').paymentApp?.value).toBe('PhonePe');
    expect(e('ಪೊನ್ತೆ ಮೂಲಕ ಆರು ಸಾವಿರ ರೂಪಾಯಿ', 'kn-IN').paymentApp?.value).toBe('PhonePe');
    expect(e('ಗೂಗಲ್ ತೆ ಮೂಲಕ ಐನೂರು ರೂಪಾಯಿ', 'kn-IN').paymentApp?.value).toBe('Google Pay');
  });
  it('Marathi "toonsaah hazaar" = 6,000 and "tainshi hazaar" = 80,000', () => {
    expect(e('OTP sanghitlavar HDFC khaadya toonsaah hazaar chaar se rupe debit jhale.', 'mr-IN').amount?.value).toBe(6400);
    expect(e('kotak khaataatoon ek laakh tainshi hazaar rupe bhare', 'mr-IN').amount?.value).toBe(180000);
  });
});

describe('a transaction ID read out with a two-digit word inside (round 83)', () => {
  it('ಅರವತ್ತೈದು (65) and the Tamil joining form ஒன்பத்தி (9) inside a read-out', () => {
    expect(extractFields('ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ ಮೂರು ಒಂದು ನಾಲ್ಕು ಒಂದು ಐದು ಒಂಬತ್ತು ಎರಡು ಅರವತ್ತೈದು ಮೂರು ಐದು ಎಂಟು ಮತ್ತೆ ಎರಡು ಸಾವಿರದ ಮೂರು ನೂರು ರೂಪಾಯಿ', { now: NOW, lang: 'kn-IN' }).utr?.value).toBe('314159265358');
    expect(extractFields('திரான் சாக்சன் டி மூன்று ஒன்னு நான்கு ஒன்னு ஐந்து ஒன்பத்தி இரண்டு ஆறு ஐந்து மூன்று ஐந்து எட்டு தொகை இரண்டாயிரத்து முன்னூறு ரூபாய்', { now: NOW, lang: 'ta-IN' }).utr?.value).toBe('314159265358');
  });
  it('a two-digit amount right after a read-out phone number stays the amount', () => {
    const e = extractFields('ನಂಬರ್ ಒಂಬತ್ತು ಎಂಟು ಏಳು ಆರು ಐದು ನಾಲ್ಕು ಮೂರು ಎರಡು ಒಂದು ಸೊನ್ನೆ ಐವತ್ತು ರೂಪಾಯಿ', { now: NOW, lang: 'kn-IN' });
    expect(e.suspectPhone?.value).toBe('9876543210');
  });
});

describe('the judge demo flows as the in-page models hear them (round 84)', () => {
  it('"ki vaah si update karo" = KYC update (Hindi); "అప్ డేట్ చేయమని" = told to update (Telugu)', () => {
    expect(extractFields('Das minute pahle ek aadmi ne bola ki vaah si update karo SBI ka account hai.', { now: NOW, lang: 'hi-IN' }).scamType?.value).toBe('fake_kyc');
    expect(extractFields('నా ఎస్బీఐ ఖాతా నుండి ఐదు వేలు రూపాయలు పోయాయి పది నిమిషాల క్రితం ఒకరు అప్ డేట్ చేయమని చెప్పారు', { now: NOW, lang: 'te-IN' }).scamType?.value).toBe('fake_kyc');
  });
});

describe('dev set 7, written text (round 85)', () => {
  type L = 'hi-IN' | 'en-IN' | 'ta-IN' | 'te-IN';
  const e = (t: string, lang: L) => extractFields(t, { now: NOW, lang });
  it('a video call plus a recording / viral threat is sextortion, even when the words are apart', () => {
    expect(e('कल रात ग्यारह बजे एक औरत ने वीडियो कॉल किया, रिकॉर्ड करके वायरल करने की धमकी दी', 'hi-IN').scamType?.value).toBe('sextortion');
    expect(e('A woman video called me last night at eleven, recorded it and threatened to make it viral', 'en-IN').scamType?.value).toBe('sextortion');
    expect(e('నిన్న రాత్రి ఒక అమ్మాయి వీడియో కాల్ చేసి రికార్డ్ చేసి వైరల్ చేస్తానని బెదిరించింది', 'te-IN').scamType?.value).toBe('sextortion');
    expect(e('My friend video called me about the KYC update', 'en-IN').scamType?.value).toBe('fake_kyc');
  });
  it('a helpline number in Indian scripts is fake customer care', () => {
    expect(e('बिजली का बिल भरने के लिए हेल्पलाइन नंबर पर कॉल किया', 'hi-IN').scamType?.value).toBe('fake_customer_care');
    expect(e('కరెంట్ బిల్లు కట్టడానికి హెల్ప్‌లైన్ నంబర్‌కి కాల్ చేశాను', 'te-IN').scamType?.value).toBe('fake_customer_care');
  });
  it('Tamil பதினொரு (11) and the 90s glued to a vowel (தொண்ணூற்றொன்பது = 99)', () => {
    const night11 = () => { const d = new Date(NOW); d.setDate(d.getDate() - 1); d.setHours(23, 0, 0, 0); return d.toISOString(); };
    expect(e('நேத்து ராத்திரி பதினொரு மணிக்கு ஒரு பெண் வீடியோ கால் பண்ணாங்க', 'ta-IN').time?.value).toBe(night11());
    expect(e('என் ஆக்சிஸ் பேங்க் அக்கவுண்ட்ல இருந்து தொள்ளாயிரத்து தொண்ணூற்றொன்பது ரூபாய் போயிடுச்சு', 'ta-IN').amount?.value).toBe(999);
  });
});

describe('dev set 7, in-page spellings (round 86)', () => {
  const e = (t: string, lang: 'mr-IN' | 'bn-IN') => extractFields(t, { now: NOW, lang });
  it('Marathi in Latin letters: akra (11), panchaahattar (75), navshay navyaan (999), "don\'t share" (दोनशे), paach sau (500)', () => {
    const night11 = () => { const d = new Date(NOW); d.setDate(d.getDate() - 1); d.setHours(23, 0, 0, 0); return d.toISOString(); };
    expect(e('Kaal raatri akra vaajata ek a bina video call kela', 'mr-IN').time?.value).toBe(night11());
    expect(e('Me maajhya HDFC khaate aata un tin laakh panchaahattar hazaar rupe guntaable.', 'mr-IN').amount?.value).toBe(375000);
    expect(e('maajhya kis bank khaataatoon navshay navyaan roope gelen.', 'mr-IN').amount?.value).toBe(999);
    expect(e("Me phone par varon saat hazaar don't share rupe paath vaale.", 'mr-IN').amount?.value).toBe(7200);
    expect(e('saat hazaar paach sau rupe gele', 'mr-IN').amount?.value).toBe(7500);
  });
  it('Bengali গোগোল পে, পাচ্য (500), আচ্ছিলিস (48), নোষণ (900), প্যানকার্ড, হেলপ লাইন নম্বর', () => {
    const a = e('আমি গোগোল পে দিয়ে বারো হাজার পাচ্য টাকা দিয়ে দিলাম।', 'bn-IN');
    expect(a.amount?.value).toBe(12500);
    expect(a.paymentApp?.value).toBe('Google Pay');
    const k = e('মেসেজ-এল-প্যানকার্ড আপ্নেটনা করলে অ্যাকাউন্ড বন্ধ হয়ে যাবে, তিন ঘন্টা আগে আমার পাঞ্জাব ন্যেশনাল ব্যাংক অ্যাকাউন্ট থেকে আচ্ছিলিস হাজার টাকা কেটে গেল।', 'bn-IN');
    expect(k.amount?.value).toBe(48000);
    expect(k.scamType?.value).toBe('fake_kyc');
    expect(e('অ্যাকাউন্ট থেকে নোষণ নিরানবই টাকা কেটে গেল।', 'bn-IN').amount?.value).toBe(999);
    expect(e('বিদ্যুতের বিল দিতে হেলপ লাইন নম্বরে ফোন করলাম', 'bn-IN').scamType?.value).toBe('fake_customer_care');
  });
});

describe('dev set 7, in-page spellings (round 87)', () => {
  const e = (t: string, lang: 'kn-IN' | 'ta-IN' | 'mr-IN') => extractFields(t, { now: NOW, lang });
  it('a cut-off "PAN card" or "account will be blocked" is a KYC scam', () => {
    expect(e('ಪ್ಯಾನ್ ಕಾರ್ ಅಪ್ಟೆಂಟ್ ಮಾಡದಿದ್ದರೆ ಖಾತೆ ಬ್ಲಾಕ್ ಆಗುತ್ತದೆ ಎಂದು ಮೆಸೆದ್ ಬಂತು', 'kn-IN').scamType?.value).toBe('fake_kyc');
    expect(e('பான் கார்த்து அப்டேட் பண்ணை அக்கவுட் பிளாக் ஆயிடும் மெசேஸ் வந்துச்சு', 'ta-IN').scamType?.value).toBe('fake_kyc');
    expect(e('ನನ್ನ ಕಾರ್ ಬ್ಲಾಕ್ ಆಯಿತು', 'kn-IN').scamType).toBeUndefined();
  });
  it('ಒಟ್ಟಿಪಿ (OTP), ಟೆಲಿಗ್ರಾಂ (Telegram), Marathi "vaajida" (o\'clock)', () => {
    expect(e('ಒಬ್ಬಡೆಲಿವರಿ ಹುಡುಗ ಪಾರ್ಸಿಲ್ಲಿ ಒಟ್ಟಿಪಿ ಕೇಳಿದ', 'kn-IN').scamType).toBeUndefined();
    expect(e('ಟೆಲಿಗ್ರಾಂ ಪ್ರೇಡಿಂಗ್ ರೂಪ್ನಲ್ಲಿ ಹಣ ಡಬಲ್ ಮಾಡುತ್ತೇವೆ ಎಂದರು', 'kn-IN').scamType?.value).toBe('investment_task');
    const night11 = () => { const d = new Date(NOW); d.setDate(d.getDate() - 1); d.setHours(23, 0, 0, 0); return d.toISOString(); };
    expect(e('Kaal raatri aakra vaajida ek aabaani video call kela', 'mr-IN').time?.value).toBe(night11());
  });
});

describe('dev set 7, in-page spellings (round 88)', () => {
  it('"kyaarhar" (11), "ek se bank" = Axis, నలదే (40), హెల్ప్లైన్ నెంబర్, শোষো (600)', () => {
    const night11 = () => { const d = new Date(NOW); d.setDate(d.getDate() - 1); d.setHours(23, 0, 0, 0); return d.toISOString(); };
    expect(extractFields('Kal raat kyaarhar baje ek aurat ne video call kiya', { now: NOW, lang: 'hi-IN' }).time?.value).toBe(night11());
    expect(extractFields('bataate hi mere ek se bank khaate se nau sau ninyaanve rupe cut gae.', { now: NOW, lang: 'hi-IN' }).bank?.value).toBe('Axis Bank');
    expect(extractFields('maine ek bank se loan liya', { now: NOW, lang: 'hi-IN' }).bank).toBeUndefined();
    expect(extractFields('నా పంజాబ్ నేషనల్ బ్యాంక్ అకౌంట్ నుండి నలదే ఎనిమిది వేల రూపాయలు పోయాయి', { now: NOW, lang: 'te-IN' }).amount?.value).toBe(48000);
    expect(extractFields('కరెంట్ బిల్లు కట్టడానికి హెల్ప్లైన్ నెంబర్ కి కాల్ చేశాను', { now: NOW, lang: 'te-IN' }).scamType?.value).toBe('fake_customer_care');
    expect(extractFields('আমি তিন হাজার শোষো টাকা পাঠিয়ে দিলাম।', { now: NOW, lang: 'bn-IN' }).amount?.value).toBe(3600);
  });
});

describe('dev set 7, in-page spellings (round 89)', () => {
  const e = (t: string, lang: 'ta-IN' | 'bn-IN') => extractFields(t, { now: NOW, lang });
  it('a misheard first 9 (உண்பது, নেক) before nine more digits is a mobile number', () => {
    expect(e('உண்பது நான்கு ஐந்து ஆறு ஒன்று இரண்டு மூன்று பூஷ்யம் ஏழு எட்டு நம்பர் இருந்து கால் பண்ணார்', 'ta-IN').suspectPhone?.value).toBe('9456123078');
    expect(e('একজন নেক চার পাচ ছয় এক দুই-তিন সূন্য সাত আট থেকে ফোন করে', 'bn-IN').suspectPhone?.value).toBe('9456123078');
    expect(e('நான் உண்பது சாப்பாடு', 'ta-IN').suspectPhone).toBeUndefined();
  });
  it('দূষ্য (200) glued to টাকা, ஓடிப் கேட் (OTP asked), ஹெல்ப் நம்பர் (help number)', () => {
    expect(e('আমি ফোন পেদিয়ে সাত হাজার দূষ্যটাকা পাঠিয়ে দিলাম।', 'bn-IN').amount?.value).toBe(7200);
    expect(e('ஒரு டெலிவரி ஆள் பார்சலுக்கு ஓடிப் கேட்டார்', 'ta-IN').scamType).toBeUndefined();
    expect(e('அவன் ஓடிப்போயிட்டான்', 'ta-IN').scamType).toBeUndefined();
    expect(e('கரண் பில் கட்டர் ஹெல்ப் நம்பருக்கு கால் பண்ணேன்', 'ta-IN').scamType?.value).toBe('fake_customer_care');
  });
});

describe('dev set 6, in-page spellings (round 90)', () => {
  it('a Kannada glued digit pair (ಒಂಬತ್ತೆರಡು = 9, 2) inside a read-out transaction number', () => {
    const r = extractFields('ಕ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ ಮೂರು ಒಂದು ನಾಲ್ಕು ಒಂದು ಐದು ಒಂಬತ್ತೆರಡು ಆರು ಐದು ಮೂರು ಐದು ಎಂಟು ಮತ್ತೆ ಎರಡು ಸಾವಿರದ ಮೂರು ನೂರು ರೂಪಾಯಿ', { now: NOW, lang: 'kn-IN' });
    expect(r.utr?.value).toBe('314159265358');
    expect(r.amount?.value).toBe(2300);
    // ಒಂದೆರಡು ("one or two") outside a read-out stays ordinary
    expect(extractFields('ಒಂದೆರಡು ದಿನಗಳ ಹಿಂದೆ ಐದು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು', { now: NOW, lang: 'kn-IN' }).amount?.value).toBe(5000);
  });
});

describe('dev sets 5 and 7, in-page spellings (round 91)', () => {
  it('Bengali পান (5) inside a read-out, Tamil அக்கவும் (account, cut), Marathi "hazaar sahaayten" (600)', () => {
    expect(extractFields('যে নম্বর থেকে ফোন এসেছিল সেটা নয় এক দুই তিন চার পান ছয় সাথ আট শূন্য।', { now: NOW, lang: 'bn-IN' }).suspectPhone?.value).toBe('9123456780');
    expect(extractFields('நான் ஐசிசி அக்கவும் இருந்து மூணு லட்சம் ரூபாய் போட்டேன்', { now: NOW, lang: 'ta-IN' }).bank?.value).toBe('ICICI Bank');
    expect(extractFields('என் அக்கா இருந்து ஐந்தாயிரம் ரூபாய்', { now: NOW, lang: 'ta-IN' }).bank).toBeUndefined();
    expect(extractFields('mid tin hazaar sahaayten rupe paath vaale.', { now: NOW, lang: 'mr-IN' }).amount?.value).toBe(3600);
    expect(extractFields('mala sahaayta pahije, tin hazaar rupe gele', { now: NOW, lang: 'mr-IN' }).amount?.value).toBe(3000);
  });
});

describe('the agent notes (round 92)', () => {
  it('an English restatement from the agent becomes report fields through the same rules', async () => {
    const { notesToExtraction } = await import('./agent');
    const e = notesToExtraction(['I lost $10,000 from my ICICI Bank account yesterday to a fake investment app.', 'UTR 403218765432.'], NOW);
    expect(e.amount?.value).toBe(10000);
    expect(e.amount?.currency).toBe('USD');
    expect(e.bank?.value).toBe('ICICI Bank');
    expect(e.scamType?.value).toBe('investment_task');
    expect(e.time).toBeDefined();
    expect(notesToExtraction(['Nothing about money here.'], NOW)).toEqual({});
  });
});

describe('dev set 6, in-page spellings (round 92)', () => {
  it('Bengali লাখ glued onto the next number, "তিনদি নাগে" (3 days ago); Marathi "baasus hazaar" (62,000), "kota kaadam" (Kotak card)', () => {
    const bn = extractFields('তিনদি নাগে আমার কুটাগ কার থেকে এক লাগপনেরও হাজার টাকা চলে গেছে।', { now: NOW, lang: 'bn-IN' });
    expect(bn.amount?.value).toBe(115000);
    expect(bn.time?.value).toBeDefined();
    expect(extractFields('আমার টাকা লাগবে পাঁচ হাজার', { now: NOW, lang: 'bn-IN' }).amount?.value).toBe(5000);
    expect(extractFields('maajha bank aur badodak khaakyaattoo mein baasus hazaar rupe ke lie.', { now: NOW, lang: 'mr-IN' }).amount?.value).toBe(62000);
    expect(extractFields('aani tin divsampur bhi maajha kota kaadam dhoondh ek laakh pandrah hazaar rupe ke lie.', { now: NOW, lang: 'mr-IN' }).bank?.value).toBe('Kotak Mahindra Bank');
    expect(extractFields('Kota la jaayche aahe', { now: NOW, lang: 'mr-IN' }).bank).toBeUndefined();
  });
});

describe('dev set 5, in-page spellings (round 93)', () => {
  it('Bengali সাজার (হাজার) between numbers and চল্লি (40); Tamil கஷ்டம் கேனு (customer care)', () => {
    expect(extractFields('আমি এসবিআই অ্যাকাউন্ট থেকে দুই লাখ চল্লি সাজার টাকা দিয়েছি।', { now: NOW, lang: 'bn-IN' }).amount?.value).toBe(240000);
    expect(extractFields('তাকে সাজা দেওয়া হবে, আমি পাঁচ হাজার টাকা হারিয়েছি', { now: NOW, lang: 'bn-IN' }).amount?.value).toBe(5000);
    expect(extractFields('நேத்து ராத்திரி எட்டு மணிக்கு கஷ்டம் கேனு சொல்லி கால் பண்ணாங்க', { now: NOW, lang: 'ta-IN' }).scamType?.value).toBe('fake_customer_care');
    expect(extractFields('ரொம்ப கஷ்டம் ஆயிடுச்சு', { now: NOW, lang: 'ta-IN' }).scamType).toBeUndefined();
  });
});

describe('dev sets 6 and 7, in-page spellings (round 94)', () => {
  it('Marathi "Nitin hazaar" (mee tin hazaar), Bengali চাত্র (75) before হাজার, English "8000 0750 rupees" (8,750)', () => {
    expect(extractFields('Nitin hazaar sahaashir ke paas mein le.', { now: NOW, lang: 'mr-IN' }).amount?.value).toBe(3600);
    expect(extractFields('Nitin ne paise ghetle, 500 rupaye', { now: NOW, lang: 'mr-IN' }).amount?.value).toBe(500);
    expect(extractFields('আমি আমার এইচডিফসি অ্যাকাউন্ট থেকে তিন লাগ-চাত্র হাজার টাকা দিয়েছি।', { now: NOW, lang: 'bn-IN' }).amount?.value).toBe(375000);
    expect(extractFields('সে ছাত্র, পাঁচ হাজার টাকা', { now: NOW, lang: 'bn-IN' }).amount?.value).toBe(5000);
    expect(extractFields('when I scanned 8000 0750 rupees went from my account', { now: NOW, lang: 'en-IN' }).amount?.value).toBe(8750);
    expect(extractFields('my pin 0750 and 8000 rupees', { now: NOW, lang: 'en-IN' }).amount?.value).toBe(8000);
  });
});
