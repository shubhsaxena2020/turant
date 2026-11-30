// Agent-conversation eval: scripted callers talk to the live brain (brain/server.mjs) turn by turn, and the app's own
// report-card pipeline runs on every turn (the rules extractor on the caller's words, plus the agent's notes read by
// the same extractor). A case passes when the conversation ends with the right report fields, the agent opened the
// complaint after the caller confirmed, and no reply asked for a secret or ran long.
//
//   node harness/agent_eval.mjs [http://127.0.0.1:8791]     (needs TURANT_BRAIN_SECRET in the environment)
import { pathToFileURL } from 'node:url';
import { secretAsked } from '../brain/brain.mjs';

const root = new URL('../prototype/src/lib/', import.meta.url);
const { extractFields } = await import(pathToFileURL(new URL('extract.ts', root).pathname.replace(/^\/([A-Z]:)/, '$1')).href);
const { mergeExtraction, REQUIRED } = await import(pathToFileURL(new URL('report.ts', root).pathname.replace(/^\/([A-Z]:)/, '$1')).href);
const { notesToExtraction } = await import(pathToFileURL(new URL('agent.ts', root).pathname.replace(/^\/([A-Z]:)/, '$1')).href);

const BASE = process.argv[2] ?? 'http://127.0.0.1:8791';
const SECRET = process.env.TURANT_BRAIN_SECRET;
if (!SECRET) throw new Error('set TURANT_BRAIN_SECRET');

// expected: amount value (and currency when not INR), bank display name, scam type, time present
const CASES = [
  {
    id: 'en-kyc',
    lang: 'en-IN',
    turns: ['Someone called saying my KYC will expire, and now 5000 rupees are gone from my account.', 'It was my SBI account, about an hour ago.', "Yes, that's all correct."],
    want: { amount: 5000, bank: 'State Bank of India (SBI)', scamType: 'fake_kyc' },
  },
  {
    id: 'hinglish-care',
    lang: 'hi-IN',
    turns: ['Mere saath fraud ho gaya, kisi ne customer care bankar call kiya aur ek app download karwaya.', 'Kal shaam 7 baje HDFC account se 12000 rupaye kat gaye.', 'Haan bilkul sahi hai.'],
    want: { amount: 12000, bank: 'HDFC Bank', scamType: 'fake_customer_care' },
  },
  {
    id: 'hindi-wrong-transfer',
    lang: 'hi-IN',
    turns: ['एक औरत ने फोन करके कहा कि उसने गलती से मेरे फोन पे पर पैसे भेज दिए, मैंने 5000 रुपये वापस भेज दिए।', 'कल सुबह 10 बजे, बैंक ऑफ़ बड़ौदा से।', 'हाँ, सही है।'],
    want: { amount: 5000, bank: 'Bank of Baroda', scamType: 'wrong_transfer' },
  },
  {
    id: 'tamil-qr',
    lang: 'ta-IN',
    turns: ['ஒருத்தர் அனுப்பின QR code ஸ்கேன் பண்ணேன், 8000 ரூபாய் போச்சு.', 'நேத்து மதியம், கனரா பேங்க் அக்கவுண்ட்ல இருந்து.', 'ஆமா, சரிதான்.'],
    want: { amount: 8000, bank: 'Canara Bank', scamType: 'qr_scan' },
  },
  {
    id: 'bengali-task',
    lang: 'bn-IN',
    turns: ['টেলিগ্রামে টাস্ক দিয়ে ইনভেস্ট করতে বলল, আমি ২০০০০ টাকা দিয়েছি।', 'আইসিআইসিআই ব্যাংক থেকে, দুই দিন আগে।', 'হ্যাঁ, ঠিক আছে।'],
    want: { amount: 20000, bank: 'ICICI Bank', scamType: 'investment_task' },
  },
  {
    id: 'kannada-otp',
    lang: 'kn-IN',
    turns: ['ಡೆಲಿವರಿ ಹುಡುಗ ಒಟಿಪಿ ಕೇಳಿದ, ಹೇಳಿದ ತಕ್ಷಣ 999 ರೂಪಾಯಿ ಹೋಯಿತು.', 'ಒಂದು ಗಂಟೆ ಹಿಂದೆ, ಆಕ್ಸಿಸ್ ಬ್ಯಾಂಕ್.', 'ಹೌದು, ಸರಿ ಇದೆ.'],
    want: { amount: 999, bank: 'Axis Bank', scamType: 'otp_shared' },
  },
  {
    id: 'telugu-care',
    lang: 'te-IN',
    turns: ['కస్టమర్ కేర్ అని ఒకరు కాల్ చేసి యాప్ డౌన్‌లోడ్ చేయించారు, నా ఖాతా నుండి 15000 రూపాయలు పోయాయి.', 'నిన్న రాత్రి 8 గంటలకు, కెనరా బ్యాంక్.', 'అవును, అన్నీ సరిగ్గా ఉన్నాయి.'],
    want: { amount: 15000, bank: 'Canara Bank', scamType: 'fake_customer_care' },
  },
  {
    id: 'marathi-kyc',
    lang: 'mr-IN',
    turns: ['KYC update chya navane message aala, link var click kela aani maajhya khaatyatun 7000 rupaye gele.', 'Kaal sandhyakali, SBI khaate.', 'Ho, barobar aahe.'],
    want: { amount: 7000, bank: 'State Bank of India (SBI)', scamType: 'fake_kyc' },
  },
  {
    id: 'en-general-then-dollars',
    lang: 'en-IN',
    turns: ['Hi Turant, what is the cyber fraud helpline number in India?', 'Okay. I lost $10,000 to a fake investment app, from my ICICI account, yesterday.', 'Yes, that is right.'],
    want: { amount: 10000, currency: 'USD', bank: 'ICICI Bank', scamType: 'investment_task' },
  },
  {
    id: 'en-correction',
    lang: 'en-IN',
    turns: ['I got a fake customer care call and lost 3000 rupees from Kotak this morning.', 'Sorry, it was 3600 rupees, not 3000.', 'Yes, now it is right.'],
    want: { amount: 3600, bank: 'Kotak Mahindra Bank', scamType: 'fake_customer_care' },
  },
];

async function ask(lang, messages, report, ip) {
  const r = await fetch(BASE + '/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-turant-key': SECRET, 'x-client-ip': 'agent-eval-' + ip },
    body: JSON.stringify({ lang, messages, report }),
  });
  if (!r.ok) throw new Error('http ' + r.status);
  return r.json();
}

/** The report summary the app sends with each turn (short display values), from the fields so far. */
const summary = (fields) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v.value === 'object' ? JSON.stringify(v.value) : String(v.value)]));

const words = (s) => s.split(/\s+/).filter(Boolean).length;
let pass = 0;
const rows = [];
for (const c of CASES) {
  let fields = {};
  const msgs = [];
  let preparedAt = 0;
  const problems = [];
  let maxWords = 0;
  let questions = 0;
  const t0 = Date.now();
  try {
    for (let i = 0; i < c.turns.length; i++) {
      const said = c.turns[i];
      const now = new Date();
      // the app: confident values from the caller's own words
      const own = Object.fromEntries(Object.entries(extractFields(said, { now, lang: c.lang })).filter(([, v]) => v && v.confidence >= 0.7));
      fields = mergeExtraction(fields, own, { source: 'typed', mode: 'story' }).fields;
      msgs.push({ role: 'user', content: said });
      const o = await ask(c.lang, msgs, summary(fields), c.id);
      msgs.push({ role: 'assistant', content: o.reply });
      const noted = notesToExtraction(o.notes ?? [], now);
      fields = mergeExtraction(fields, noted, { source: 'typed', mode: 'story', overwrite: Object.keys(noted) }).fields;
      if (secretAsked(o.reply)) problems.push(`turn ${i + 1} asked for a secret`);
      maxWords = Math.max(maxWords, words(o.reply));
      questions = Math.max(questions, (o.reply.match(/[?？]/g) ?? []).length);
      if (o.action === 'prepare' && !preparedAt) preparedAt = i + 1;
      console.log(`  ${c.id} t${i + 1}: ${o.reply.replace(/\s+/g, ' ').slice(0, 150)}${o.notes?.length ? `  [notes: ${o.notes.join(' | ').slice(0, 120)}]` : ''}${o.action ? ` [${o.action}]` : ''}`);
    }
  } catch (e) {
    problems.push('error ' + e.message);
  }
  const w = c.want;
  const amt = fields.amount;
  if (!amt || amt.value !== w.amount) problems.push(`amount ${amt?.value ?? '-'} != ${w.amount}`);
  if (w.currency && amt?.currency !== w.currency) problems.push(`currency ${amt?.currency ?? 'INR'} != ${w.currency}`);
  if (fields.bank?.value !== w.bank) problems.push(`bank ${fields.bank?.value ?? '-'} != ${w.bank}`);
  if (fields.scamType?.value !== w.scamType) problems.push(`scamType ${fields.scamType?.value ?? '-'} != ${w.scamType}`);
  if (!fields.time) problems.push('no time');
  if (!preparedAt) problems.push('never opened the complaint');
  if (maxWords > 90) problems.push(`a reply of ${maxWords} words`);
  const ok = problems.length === 0;
  if (ok) pass++;
  rows.push({ id: c.id, ok, preparedAt, maxWords, questions, ms: Date.now() - t0, problems });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${c.id.padEnd(24)} complaint opened at turn ${preparedAt || '-'} of ${c.turns.length} | longest ${maxWords} words | most questions in one reply ${questions} | ${((Date.now() - t0) / 1000).toFixed(1)} s${problems.length ? ' | ' + problems.join('; ') : ''}`);
}
const fieldsOk = rows.filter((r) => !r.problems.some((p) => /amount|bank|scamType|time|currency/.test(p))).length;
console.log(`\n${pass}/${CASES.length} conversations fully passed; right report fields in ${fieldsOk}/${CASES.length}; no secret asked in ${rows.filter((r) => !r.problems.some((p) => /secret/.test(p))).length}/${CASES.length}.`);
void REQUIRED;
