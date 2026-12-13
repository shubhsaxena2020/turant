// Turant finale deck (Scaler x Wispr "India Runs on Voice", 13 Dec 2026).
// Run: NODE_PATH=$(npm root -g) node build.js
const path = require('path');
const pptxgen = require('pptxgenjs');
const { applyTheme } = require('C:/Users/shubh/.claude/skills/pptx/scripts/apply_theme.js');

const THEME = {
  name: 'Turant Ink',
  headFontFace: 'Calibri',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '16131F', lt1: 'F6F1E9', dk2: '241F33', lt2: 'B9B2C9',
    accent1: 'FF5A36', accent2: 'D9C7FF', accent3: '6FD3B8', accent4: 'FFC857', accent5: '8E86A8', accent6: '3A3350',
    hlink: 'D9C7FF', folHlink: 'B9B2C9',
  },
};
const HEX = THEME.colors;
const SHOTS = 'C:/Users/shubh/Projects/bfb-android/harness/android-shots/';
const SCRATCH = 'C:/Users/shubh/AppData/Local/Temp/claude/s/340030136914/scratchpad/';

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5
pres.title = 'Turant: report UPI fraud by voice';
pres.author = 'Shubh Saxena';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

pres.defineSlideMaster({
  title: 'CONTENT',
  background: { color: HEX.dk1 },
  objects: [
    { text: { text: 'TURANT', options: { x: 0.6, y: 7.0, w: 3, h: 0.3, fontSize: 10, bold: true, color: C.accent1, charSpacing: 3, margin: 0 } } },
    { text: { text: 'India Runs on Voice · Finale · 13 Dec 2026', options: { x: 6.6, y: 7.0, w: 5.6, h: 0.3, fontSize: 10, color: C.background2, align: 'right', margin: 0 } } },
    { placeholder: { options: { name: 'kicker', type: 'body', x: 0.6, y: 0.45, w: 12, h: 0.35, fontSize: 13, bold: true, color: C.accent1, margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.8, w: 12.1, h: 1.0, fontSize: 32, bold: true, color: C.background1, valign: 'top', margin: 0 }, text: '' } },
  ],
  slideNumber: { x: 12.4, y: 7.0, w: 0.4, h: 0.3, fontSize: 10, color: C.background2 },
});
pres.defineSlideMaster({ title: 'COVER', background: { color: HEX.dk1 }, objects: [] });

let n = 0;
function slide(kicker, title, section) {
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: section });
  s.addText(kicker, { placeholder: 'kicker' });
  s.addText(title, { placeholder: 'title' });
  n++;
  return s;
}
const T = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, color: C.background1, fontSize: 16, valign: 'top', ...o });
function card(s, x, y, w, h, head, body, accent = C.accent1, name) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: C.text2 }, line: { color: C.accent6, width: 1 }, objectName: name });
  s.addShape(pres.shapes.RECTANGLE, { x: x + 0.25, y: y + 0.28, w: 0.42, h: 0.06, fill: { color: accent }, line: { type: 'none' } });
  T(s, head, { x: x + 0.25, y: y + 0.45, w: w - 0.5, h: 0.5, fontSize: 17, bold: true });
  T(s, body, { x: x + 0.25, y: y + 0.98, w: w - 0.5, h: h - 1.1, fontSize: 13.5, color: C.background2, paraSpaceAfter: 4 });
}
function stat(s, x, y, w, big, label, src, color = C.accent1) {
  T(s, big, { x, y, w, h: 0.9, fontSize: 40, bold: true, color });
  T(s, label, { x, y: y + 0.92, w, h: 0.75, fontSize: 14 });
  T(s, src, { x, y: y + 1.62, w, h: 0.35, fontSize: 10, color: C.accent5 });
}
function phone(s, file, x, y, h, caption) {
  const w = h * 0.4615;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - 0.06, y: y - 0.06, w: w + 0.12, h: h + 0.12, rectRadius: 0.12, fill: { color: '000000' }, line: { color: HEX.accent6, width: 1 } });
  s.addImage({ path: file, x, y, w, h, altText: caption });
  if (caption) T(s, caption, { x: x - 0.3, y: y + h + 0.12, w: w + 0.6, h: 0.35, fontSize: 11.5, color: C.background2, align: 'center' });
}

// 1. Cover
pres.addSection({ title: 'Opening' });
{
  const s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Opening' }); n++;
  T(s, 'TURANT', { x: 0.8, y: 0.7, w: 6, h: 0.5, fontSize: 16, bold: true, color: C.accent1, charSpacing: 4 });
  T(s, 'Lost money to a UPI scam?\nSay what happened.\nTurant does the work.', { x: 0.8, y: 1.6, w: 7.6, h: 3.0, fontSize: 44, bold: true, lineSpacingMultiple: 0.95 });
  T(s, 'A voice agent that blocks, reports and chases a fraud debit for you, in your own language.', { x: 0.8, y: 4.75, w: 7.4, h: 0.9, fontSize: 18, color: C.background2 });
  T(s, 'Shubh Saxena · Scaler × Wispr · India Runs on Voice · Finale, 13 Dec 2026', { x: 0.8, y: 6.55, w: 8, h: 0.4, fontSize: 12, color: C.accent5 });
  T(s, 'turant-app.vercel.app   ·   github.com/shubhsaxena2020/turant', { x: 0.8, y: 6.15, w: 8, h: 0.4, fontSize: 13, color: C.accent2 });
  phone(s, SCRATCH + 'phone1.png', 9.6, 0.75, 5.6, 'Running on a Redmi Note 5 Pro');
  s.addNotes('One line: when a UPI debit you did not make hits your account, you talk to Turant once and it blocks, reports and chases the money with you. Then go straight to the live demo.');
}

// 2. The user and the moment
pres.addSection({ title: 'Problem and market' });
{
  const s = slide('THE USER', 'One person, one moment: ₹10,000+ just left their account', 'Problem and market');
  T(s, [
    { text: 'Who: ', options: { bold: true, color: HEX.accent1 } },
    { text: 'an Indian UPI user who has just seen a debit they did not make. Often a first-time smartphone user, a senior, or someone more at ease speaking Hindi or Hinglish than typing English.', options: { breakLine: true } },
    { text: ' ', options: { breakLine: true, fontSize: 8 } },
    { text: 'The moment: ', options: { bold: true, color: HEX.accent1 } },
    { text: 'panic. The money can still be frozen, but only if they act within hours, and they must do four things at once:', options: {} },
  ], { x: 0.6, y: 1.95, w: 6.2, h: 2.6, fontSize: 18, paraSpaceAfter: 6 });
  const steps = [['1', 'Block the card or UPI', 'find the bank’s real number, not a fake one from a search'], ['2', 'Call 1930', 'the line is busy; registering takes 16–18 minutes'], ['3', 'File on cybercrime.gov.in', 'OTP login, captcha, English form, 200+ characters'], ['4', 'Write to the bank', 'with the 12-digit UTR hidden in an SMS']];
  steps.forEach(([k, h, b], i) => {
    const y = 1.95 + i * 1.18;
    s.addShape(pres.shapes.OVAL, { x: 7.3, y, w: 0.62, h: 0.62, fill: { color: C.accent1 }, line: { type: 'none' } });
    T(s, k, { x: 7.3, y: y + 0.08, w: 0.62, h: 0.45, fontSize: 18, bold: true, color: C.text1, align: 'center' });
    T(s, h, { x: 8.15, y: y - 0.02, w: 4.6, h: 0.4, fontSize: 18, bold: true });
    T(s, b, { x: 8.15, y: y + 0.4, w: 4.6, h: 0.5, fontSize: 13.5, color: C.background2 });
  });
  T(s, 'Most wait for a relative to help. By then the money has moved.', { x: 0.6, y: 5.0, w: 6.2, h: 0.9, fontSize: 20, bold: true, color: C.accent4 });
  s.addNotes('Be specific: not everyone, the person in the first hour after a fraud debit. Sources: 1930 registration time 16-18 min (Bihar, May 2026); portal requirements observed on cybercrime.gov.in. Golden hour: Hyderabad Cyber Crime DCP, Jul 2024 (report within ~1-3 hours to recover).');
}

// 3. Pain and size
{
  const s = slide('THE PAIN AND THE SIZE', 'Huge losses, and speed is what gets money back', 'Problem and market');
  stat(s, 0.6, 2.0, 3.9, '₹22,495 cr', 'lost to cyber fraud in 2025, across 24,02,579 complaints (about 6,580 a day)', 'MHA, 2025 figures');
  stat(s, 4.75, 2.0, 3.9, '₹93,600', 'at stake per complaint on average (₹22,495 cr ÷ 24.0 lakh)', 'Derived from MHA figures');
  stat(s, 8.9, 2.0, 3.9, '₹11,158 cr', 'held back by 1930 / CFCFRMS when reports came fast (to 30 Jun 2026)', 'Rajya Sabha, Aug 2026', HEX.accent3);
  stat(s, 0.6, 4.4, 3.9, '18%', 'of the money lost by seniors, who file only 4% of complaints (₹3.87 lakh each)', 'MHA, Aug 2026', HEX.accent4);
  stat(s, 4.75, 4.4, 3.9, '870 M', 'internet users use Indian languages; the complaint form is in English', 'IAMAI-Kantar 2024', HEX.accent2);
  stat(s, 8.9, 4.4, 3.9, '140 M', 'Indians already use voice commands, 55% of them rural', 'IAMAI-Kantar 2024', HEX.accent2);
  s.addNotes('Market: 24 lakh financial-fraud complainants a year is the core user base. Wider reach: 870M Indian-language internet users, 140M voice users. UPI did 25.47 billion transactions worth ₹31.53 lakh crore in Oct 2026 (NPCI, via media). Sources in deck/DECK.md.');
}

// 4. Real victims, from public sources (no own interviews yet; said plainly on the slide)
{
  const s = slide('EVIDENCE FROM REAL VICTIMS · PUBLIC SOURCES', 'After the fraud, most people are left on their own', 'Problem and market');
  stat(s, 0.6, 1.95, 3.8, '51%', 'of UPI-fraud victims filed no official complaint at all', 'LocalCircles survey, 32,000+ responses, 365 districts, Jun 2025');
  stat(s, 4.75, 1.95, 3.8, '~3%', 'of 65.89 lakh fraud complaints on the national portal became an FIR', 'Lok Sabha written reply, Jul 2026 (via The420.in)', HEX.accent4);
  stat(s, 8.9, 1.95, 3.8, '14%', 'of 1,48,865 calls to 1930 in Karnataka led to an FIR in 2024 (47% in 2021)', 'Deccan Herald, Feb 2025', HEX.accent3);
  const quotes = [
    ['“Many victims mistakenly believe that calling the helpline alone is sufficient.”', 'Karnataka CID investigator · Deccan Herald, Feb 2025'],
    ['Officers “say they are working on your case but don’t get back for months.”', 'Jane, 62, Delhi NCR, scam victim · The Quint, Apr 2025'],
    ['“There is no coordination between them.”', 'Chitra, 59, lost ₹21 lakh · The Quint, Apr 2025'],
  ];
  quotes.forEach(([q, who], i) => {
    const x = 0.6 + i * 4.15;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 4.3, w: 3.95, h: 1.75, rectRadius: 0.08, fill: { color: C.text2 }, line: { color: C.accent6, width: 1 } });
    T(s, q, { x: x + 0.25, y: 4.45, w: 3.45, h: 1.0, fontSize: 15, italic: true });
    T(s, who, { x: x + 0.25, y: 5.55, w: 3.45, h: 0.4, fontSize: 10.5, color: C.accent5 });
  });
  T(s, 'Public surveys, Parliament replies and news, read 13 Dec 2026. Our own user interviews start with the pilot.', { x: 0.6, y: 6.3, w: 12.1, h: 0.35, fontSize: 12.5, color: C.accent2 });
  s.addNotes([
    'These are public sources, not our interviews. Say that plainly if asked.',
    '51%: LocalCircles press release, 26 Jun 2025, https://www.localcircles.com/a/press/page/upi-fraud-complaint (32,000+ responses, 365 districts, Mar–Jun 2025; of those who did complain, 38% used the cyber crime portal).',
    '~3%: 1,95,760 FIRs from 65.89 lakh financial-fraud complaints on NCRP; Lok Sabha written reply by MoS Home Bandi Sanjay Kumar, reported by The420.in, 22 Jul 2026, https://the420.in/india-cybercrime-data-i4c-lok-sabha-fraud-losses/',
    '14%: Deccan Herald, 10 Feb 2025, https://www.deccanherald.com/india/karnataka/cybercrime-in-karnataka-over-1-lakh-calls-but-only-around-20k-firs-3397688 — 20,875 FIRs vs 1,48,865 calls to 30 Nov 2024. Caveat: one person can call many times, so calls are not cases.',
    'Quotes from Jane and Chitra: The Quint, 17 Apr 2025, https://www.thequint.com/amp/story/news/digital-arrest-victims-lost-crores-left-to-fend-for-themselves (digital-arrest victims).',
    'Why it matters for Turant: people stop after one step (a call) or never start. Turant keeps going: block, 1930, the portal complaint, the bank letter, follow-up.',
  ].join('\n'));
}

// 5. Today and competitors
pres.addSection({ title: 'Edge and adoption' });
{
  const s = slide('HOW PEOPLE COPE TODAY', 'Every option today gives advice or a form. None does the work.', 'Edge and adoption');
  const rows = [
    ['1930 helpline', 'Busy lines; an operator types the complaint by hand in 16–18 min', 'Turant hands the caller a complete script with the UTR, amount and time'],
    ['cybercrime.gov.in', 'OTP login, captcha, English form, 200+ characters, no voice', 'Turant fills the form to the preview; the person presses submit'],
    ['Bank branch / IVR', 'Phone-menu maze, hold music, generic emails', 'Turant gives the official block number and writes the dispute letter'],
    ['ChatGPT-style chatbots', 'Generic advice; can invent numbers; no action', 'Turant’s rules write the fields; it never asks for an OTP'],
    ['Truecaller, bank apps', 'Prevention before the fraud, not recovery after it', 'Turant starts at the debit, when recovery is still possible'],
  ];
  const head = { bold: true, color: HEX.dk1, fill: { color: HEX.accent1 }, fontSize: 14 };
  const data = [[{ text: 'Today', options: head }, { text: 'What goes wrong', options: head }, { text: 'Turant instead', options: head }]]
    .concat(rows.map(r => [{ text: r[0], options: { bold: true } }, { text: r[1], options: { color: HEX.lt2 } }, { text: r[2] }]));
  s.addTable(data, { x: 0.6, y: 2.0, w: 12.1, colW: [2.6, 4.7, 4.8], fontFace: 'Calibri', fontSize: 14, color: HEX.lt1, fill: { color: HEX.dk2 }, border: { type: 'solid', pt: 1, color: HEX.accent6 }, rowH: 0.78, valign: 'middle', margin: 0.08 });
  s.addNotes('Competitors are habits and portals, not apps. Our switch reason: one spoken story replaces four separate tasks, in their language.');
}

// 6. Product
{
  const s = slide('THE PRODUCT', 'Speak once. The agent does the work.', 'Edge and adoption');
  const items = [
    ['Block now, in one tap', 'Your bank’s official card-block number (sourced, dated) plus Dial 1930, before any question'],
    ['Complaint fills as you talk', 'Amount, bank, time, UTR, scam type in 7 languages and Hinglish; it asks only for what is missing'],
    ['Money trail', 'Which bank got the money, whether the link is a new scam site, your nearest cyber police'],
    ['Portal autopilot', 'Fills cybercrime.gov.in up to the preview; you type the OTP and press submit yourself'],
    ['Email and call the bank', 'Sends the exact letter you approved; navigates the bank’s phone menu and connects you to a person'],
    ['Android: finds the debit SMS', 'Reads only bank alerts, with your consent; you tap the right one and it becomes evidence'],
  ];
  items.forEach(([h, b], i) => {
    const y = 1.95 + i * 0.8;
    s.addShape(pres.shapes.RECTANGLE, { x: 0.6, y: y + 0.08, w: 0.08, h: 0.6, fill: { color: i < 2 ? C.accent1 : C.accent2 }, line: { type: 'none' } });
    T(s, h, { x: 0.85, y, w: 7.4, h: 0.35, fontSize: 17, bold: true });
    T(s, b, { x: 0.85, y: y + 0.36, w: 7.4, h: 0.4, fontSize: 13, color: C.background2 });
  });
  phone(s, SHOTS + '04-sms-candidates.png', 8.75, 1.95, 4.2, 'Finds the debit SMS');
  phone(s, SHOTS + '06-dialer-1930.png', 10.95, 1.95, 4.2, '1930, one tap');
  s.addNotes('Orange = the fast path everyone gets. Lavender = the agents that act for you. Every outward action (submit, send, call) waits for the person to confirm.');
}

// 7. Live demo cue
pres.addSection({ title: 'Technical depth' });
{
  const s = slide('LIVE DEMO', '“₹15,000 just went from my ICICI account. I didn’t do it.”', 'Technical depth');
  const flow = ['Speak the story (English or Hinglish)', 'Block now: ICICI’s official number + Dial 1930', '1930 script with the facts filled in', 'Portal autopilot fills the form to the preview', 'Money trail and the bank letter, ready to send'];
  flow.forEach((t, i) => {
    const x = 0.6 + i * 2.47;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.6, w: 2.25, h: 1.9, rectRadius: 0.08, fill: { color: i === 0 ? C.accent1 : C.text2 }, line: { color: C.accent6, width: 1 } });
    T(s, String(i + 1), { x: x + 0.2, y: 2.75, w: 1, h: 0.5, fontSize: 24, bold: true, color: i === 0 ? C.text1 : C.accent1 });
    T(s, t, { x: x + 0.2, y: 3.3, w: 1.9, h: 1.1, fontSize: 14, bold: true, color: i === 0 ? C.text1 : C.background1 });
  });
  T(s, 'Live at turant-app.vercel.app · on a phone · no recording', { x: 0.6, y: 5.0, w: 12, h: 0.5, fontSize: 18, color: C.accent2 });
  s.addNotes('Switch to the phone now. Core task first (steps 1-3), then the strongest feature (portal autopilot or money trail). If voice fails: type the same sentence. If the server fails: the guided flow runs fully on the phone.');
}

// 8. Architecture / what we built
{
  const s = slide('WHAT WE BUILT OURSELVES', 'Not a chatbot: the AI talks, our engine does the work', 'Technical depth');
  const box = (x, y, w, h, head, body, fill) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.06, fill: { color: fill }, line: { color: HEX.accent6, width: 1 } });
    T(s, head, { x: x + 0.15, y: y + 0.1, w: w - 0.3, h: 0.35, fontSize: 14, bold: true, color: fill === HEX.accent1 ? C.text1 : C.background1 });
    T(s, body, { x: x + 0.15, y: y + 0.45, w: w - 0.3, h: h - 0.5, fontSize: 11.5, color: fill === HEX.accent1 ? C.text1 : C.background2 });
  };
  box(0.6, 2.0, 2.7, 2.1, 'Phone', 'React + TypeScript web app; Android app (Kotlin) with SMS, dialer and share bridge. The case lives on the phone.', HEX.dk2);
  box(3.6, 2.0, 2.4, 2.1, 'Vercel API', 'Serverless proxy: origin checks, size limits, shared secret, streaming', HEX.dk2);
  box(6.3, 2.0, 6.4, 2.1, 'Turant brain (Node)', 'Claude Sonnet holds the conversation and calls our tools: note the report, prepare the complaint, money trail, portal autopilot, communications, web search. OTP requests are blocked.', HEX.dk2);
  const ours = [['Rules engine', 'Reads amounts, dates, banks, UTRs in 7 languages. Fields come only from rules: 43.5% fully correct vs 16.5% for an LLM alone'], ['Own speech-to-text', 'Whisper large-v3-turbo on the laptop’s Intel GPU; Urdu-script Hindi re-read as Hindi'], ['Evidence ledger', 'Bank SMS / CSV to rows in exact paise, deduped, versioned with corrections'], ['Three agents', 'Money trail, portal autopilot (headless browser, stops at preview), email + phone-menu agent']];
  ours.forEach(([h, b], i) => box(0.6 + i * 3.06, 4.35, 2.9, 2.2, h, b, HEX.accent1));
  T(s, 'Built by us (orange) · APIs we call: Claude, Microsoft neural voices, Gmail API, a Twilio-compatible carrier', { x: 0.6, y: 6.62, w: 12.1, h: 0.3, fontSize: 11.5, color: C.accent5 });
  s.addNotes('Tests: 92 brain tests, 532 app tests, browser end-to-end journeys, a red team of off-script probes. Agent eval: 10 of 10 scripted multi-turn callers in 7 languages end with the right fields. Red team: 33 of 33 attack and safety cases pass.');
}

// 9. Why voice
{
  const s = slide('WHY VOICE', 'In panic, people can talk. They cannot fill forms.', 'Technical depth');
  card(s, 0.6, 2.0, 3.9, 3.0, 'Their language', 'Hindi, Bengali, Marathi, Tamil, Telugu, Kannada and English, mixed freely (Hinglish). Replies are spoken back in natural Indian voices.');
  card(s, 4.72, 2.0, 3.9, 3.0, 'No typing a UTR', 'Read the 12 digits aloud, or read the whole SMS and Turant finds the number. On Android it reads the SMS itself, with consent.', HEX.accent2);
  card(s, 8.84, 2.0, 3.9, 3.0, 'Hands stay free', 'Keep the bank on the phone while Turant fills the complaint. Tap or speak to interrupt.', HEX.accent3);
  T(s, 'About 6 to 7 in 10 brand-new spoken reports come out fully correct (every field right, nothing invented). For the rest, Turant asks instead of guessing.', { x: 0.6, y: 5.3, w: 12.1, h: 0.9, fontSize: 16, color: C.accent4 });
  s.addNotes('Method: 280 fraud reports in 7 languages, Indian neural voices with noise at 15 and 5 dB, Whisper, every field scored; blind speakers never used for tuning. Limit: synthetic voices; real-phone tests across languages are next.');
}

// 10. Edge and adoption
pres.addSection({ title: 'Edge and adoption 2' });
{
  const s = slide('WHY US, AND HOW MANY', 'Hard to copy: trust, sourced data and a tested engine', 'Edge and adoption 2');
  const pts = [
    ['Trust by design', 'Never asks for an OTP; nothing is submitted, sent or dialled without the person confirming; the case stays on their phone.'],
    ['Sourced data', 'Official bank block numbers with source and date; NPCI UPI handle table; police cyber-cell directory.'],
    ['A measured engine', '280-report, 7-language test set; rules that write the fields; a red team that keeps it honest.'],
    ['Distribution', 'Cyber cells and 1930 operators send the link after a call; banks put it on fraud pages; QR posters in branches and police stations.'],
  ];
  pts.forEach(([h, b], i) => {
    const y = 1.95 + i * 1.12;
    T(s, h, { x: 0.6, y, w: 7.2, h: 0.4, fontSize: 18, bold: true, color: C.accent1 });
    T(s, b, { x: 0.6, y: y + 0.42, w: 7.2, h: 0.65, fontSize: 14, color: C.background2 });
  });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.3, y: 1.95, w: 4.4, h: 4.4, rectRadius: 0.08, fill: { color: C.text2 }, line: { color: C.accent6, width: 1 } });
  T(s, 'Planning number', { x: 8.6, y: 2.2, w: 3.8, h: 0.4, fontSize: 14, bold: true, color: C.accent2 });
  T(s, '2.4 lakh', { x: 8.6, y: 2.7, w: 3.8, h: 0.9, fontSize: 44, bold: true, color: C.accent1 });
  T(s, 'reports a year, about 660 a day, if 10% of 2025’s 24 lakh complainants use Turant.', { x: 8.6, y: 3.65, w: 3.8, h: 1.2, fontSize: 15 });
  T(s, 'An assumption, not a forecast. First target: one district cyber cell pilot.', { x: 8.6, y: 5.0, w: 3.8, h: 1.0, fontSize: 12.5, color: C.accent5 });
  s.addNotes('No partnership is signed; say so. Official signal: the Home Minister directed an AI, multi-language 1930 (Jun 2026); we will offer our extractor to it.');
}

// 11. Risks
pres.addSection({ title: 'Risks' });
{
  const s = slide('RISKS AND FALLBACKS', 'What could break it, and what we do then', 'Risks');
  const head = { bold: true, color: HEX.dk1, fill: { color: HEX.accent1 }, fontSize: 13.5 };
  const rows = [
    ['AI service down or slow', 'Opens on a guided step-by-step flow that runs fully on the phone; any compatible model can replace Claude'],
    ['Speech recognition fails', 'Own Whisper on our hardware; typing and tapping always work; it asks instead of guessing'],
    ['Wrong facts in a complaint', 'Fields come only from rules, never invented; the person reviews every detail before anything is filed'],
    ['Consent and OTP abuse', 'OTP/PIN requests are blocked; each lookup, email or call needs an explicit yes; data stays on the phone'],
    ['API and carrier cost', 'LLM only for conversation; speech-to-text runs on our own GPU; we still need to measure cost per case'],
    ['Providers not approved yet', 'Email and phone agents run in own-contact demo mode until Gmail and a carrier approve us; the portal never auto-submits'],
  ];
  const data = [[{ text: 'Risk', options: head }, { text: 'Fallback', options: head }]].concat(rows.map(r => [{ text: r[0], options: { bold: true } }, { text: r[1], options: { color: HEX.lt2 } }]));
  s.addTable(data, { x: 0.6, y: 1.9, w: 8.2, colW: [2.6, 5.6], fontFace: 'Calibri', fontSize: 12.5, color: HEX.lt1, fill: { color: HEX.dk2 }, border: { type: 'solid', pt: 1, color: HEX.accent6 }, rowH: 0.62, valign: 'middle', margin: 0.07 });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.1, y: 1.9, w: 3.6, h: 4.5, rectRadius: 0.08, fill: { color: C.text2 }, line: { color: C.accent4, width: 1.5 } });
  T(s, 'What we don’t know yet', { x: 9.35, y: 2.1, w: 3.2, h: 0.4, fontSize: 16, bold: true, color: C.accent4 });
  T(s, [
    { text: 'Accuracy on real phones and real accents (tests used synthetic voices)', options: { bullet: true, breakLine: true } },
    { text: 'Whether banks act faster on our letters', options: { bullet: true, breakLine: true } },
    { text: 'Cost per case at scale', options: { bullet: true, breakLine: true } },
    { text: 'How often the portal’s form changes', options: { bullet: true } },
  ], { x: 9.35, y: 2.6, w: 3.2, h: 3.6, fontSize: 13.5, paraSpaceAfter: 8 });
  s.addNotes('Answer straight: the email, phone and portal agents are demonstrated on simulators and own-contact mode today; live provider approval is pending.');
}

// 12. Ask
pres.addSection({ title: 'Close' });
{
  const s = slide('NEXT 90 DAYS', 'From a working agent to a pilot that recovers money', 'Close');
  const steps = [['Weeks 1–4', 'Real-phone tests with 30–50 people across 7 languages, including seniors'], ['Weeks 3–8', 'Pilot with one district cyber cell or state 1930 centre: operators send the Turant link'], ['Weeks 6–12', 'Gmail and carrier approval; Play Store release of the Android app']];
  steps.forEach(([h, b], i) => card(s, 0.6 + i * 4.12, 2.0, 3.9, 2.4, h, b, [HEX.accent1, HEX.accent2, HEX.accent3][i]));
  T(s, 'Targets: report complete within 1 hour of the fraud · UTR in 70%+ of reports · 40%+ in a language other than English · 80%+ completion for users over 60', { x: 0.6, y: 4.75, w: 12.1, h: 0.8, fontSize: 15, color: C.background2 });
  T(s, 'Ask: a pilot partner (cyber cell, bank or 1930 centre), and mentors who know the bank dispute process.', { x: 0.6, y: 5.7, w: 12.1, h: 0.8, fontSize: 19, bold: true, color: C.accent1 });
  s.addNotes('Close on the ask. Measurement is opt-in and anonymous (language, fields filled, never content).');
}

(async () => {
  const out = path.join(__dirname, 'Turant-finale.pptx');
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log('wrote', out, n, 'slides');
})();
