// Builds docs/finale/Turant-finale.pptx from the content of PITCH.md (7 slides, 16:9, speaker notes = 3-minute script).
//   NODE_PATH=<global node_modules> node docs/finale/build_pptx.js
// Numbers here must match PITCH.md and SOURCES.md; change all three together.
const path = require('path');
const pptxgen = require('pptxgenjs');
const { applyTheme } = require(path.join(process.env.USERPROFILE, '.claude', 'skills', 'pptx', 'scripts', 'apply_theme.js'));

const THEME = {
  name: 'Turant',
  headFontFace: 'Cambria',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '1A1A1A', lt1: 'FFFFFF', dk2: '034F46', lt2: 'FFFFEB',
    accent1: '034F46', accent2: 'C2410C', accent3: '2F855A', accent4: 'B7791F', accent5: 'E9D8FD', accent6: 'EEF5F3',
    hlink: '034F46', folHlink: '6B7280',
  },
};
const HEX = THEME.colors;

const pres = new pptxgen();
pres.layout = 'LAYOUT_16x9'; // 10 x 5.625 in
pres.title = 'Turant: Call Turant (Build for Bharat finale)';
pres.author = 'Team Turant';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

const W = 10, M = 0.5;
pres.defineSlideMaster({
  title: 'DARK',
  background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: M, y: 0.4, w: W - 2 * M, h: 0.9, fontSize: 28, bold: true, color: C.background2, fontFace: THEME.headFontFace, valign: 'top', margin: 0 }, text: '' } },
    { text: { text: 'Turant', options: { x: M, y: 5.2, w: 2, h: 0.3, fontSize: 11, bold: true, color: C.background2, margin: 0 } } },
  ],
  slideNumber: { x: W - M - 0.5, y: 5.2, w: 0.5, h: 0.3, fontSize: 10, color: C.background2, align: 'right' },
});
pres.defineSlideMaster({
  title: 'LIGHT',
  background: { color: C.background1 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: M, y: 0.35, w: W - 2 * M, h: 0.8, fontSize: 30, bold: true, color: C.text2, fontFace: THEME.headFontFace, valign: 'top', margin: 0 }, text: '' } },
    { text: { text: 'Turant · Build for Bharat finale', options: { x: M, y: 5.25, w: 4, h: 0.25, fontSize: 10, color: '6B7280', margin: 0 } } },
  ],
  slideNumber: { x: W - M - 0.5, y: 5.25, w: 0.5, h: 0.25, fontSize: 10, color: '6B7280', align: 'right' },
});

const card = (slide, x, y, w, h, fill, name) =>
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: fill }, objectName: name });
const dot = (slide, x, y, d, label, fill, color, name) => {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill }, objectName: name });
  slide.addText(label, { x, y, w: d, h: d, align: 'center', valign: 'middle', fontSize: 14, bold: true, color, margin: 0, isTextBox: true, objectName: name + ' label' });
};
const txt = (slide, text, o) => slide.addText(text, { isTextBox: true, margin: 0, valign: 'top', ...o });

// ---------- 1. Problem (dark) ----------
pres.addSection({ title: 'Problem' });
let s = pres.addSlide({ masterName: 'DARK', sectionTitle: 'Problem' });
s.addText('The golden hour is lost to a queue and a form', { placeholder: 'title' });
const stats = [
  ['₹22,845 cr', 'lost to cyber fraud in 2024, in 36.4 lakh incidents'],
  ['1–3 hours', 'to report it while the money can still be frozen'],
  ['16–18 min', 'to register one 1930 complaint by hand'],
  ['870 M', 'Indians use the internet in Indian languages'],
];
stats.forEach(([big, small], i) => {
  const x = M + i * 2.3, y = 1.75;
  card(s, x, y, 2.1, 2.35, C.background2, `stat card ${i + 1}`);
  txt(s, big, { x: x + 0.18, y: y + 0.3, w: 1.75, h: 0.75, fontSize: 22, bold: true, color: C.text2, fontFace: THEME.headFontFace });
  txt(s, small, { x: x + 0.18, y: y + 1.15, w: 1.75, h: 1.05, fontSize: 14, color: C.text1 });
});
txt(s, 'Sources: MHA replies to Parliament (Jul 2025, Aug 2026); Hyderabad Cyber Crime police (2024); Bihar officials (May 2026); IAMAI-Kantar 2024. Details in SOURCES.md.', { x: M, y: 4.4, w: W - 2 * M, h: 0.45, fontSize: 10, color: C.background2, italic: true });
s.addNotes(`[0:00 – 0:25] "Last year Indians lost twenty-two thousand crore rupees to cyber fraud. Money can still be frozen if you report it within about an hour, and the 1930 helpline has saved eleven thousand crore that way. But in that hour, a frightened person is searching, in English, for a number they can trust. And registering one complaint by hand takes sixteen minutes."

(Also on hand if asked: seniors lost ₹4,005 crore in 2025.)`);

// ---------- 2. Call Turant ----------
pres.addSection({ title: 'Product' });
s = pres.addSlide({ masterName: 'LIGHT', sectionTitle: 'Product' });
s.addText('Call Turant', { placeholder: 'title' });
txt(s, 'An agent you can phone from the browser, in your own language.', { x: M, y: 0.92, w: W - 2 * M, h: 0.35, fontSize: 16, italic: true, color: '374151', align: 'center' });
const points = [
  ['Talk, don’t type', 'In Hindi, English, Hinglish or Kannada. No app, no login.'],
  ['The next step first', 'Call 1930, block the card, your bank’s official number.'],
  ['The complaint writes itself', 'Amount, time, scam type and bank, while you talk.'],
  ['You stay in control', 'Tap to interrupt any reply. You file; Turant prepares.'],
];
points.forEach(([h, b], i) => {
  const y = 1.5 + i * 0.86;
  dot(s, M, y + 0.05, 0.5, String(i + 1), C.text2, C.background1, `point ${i + 1}`);
  txt(s, h, { x: M + 0.7, y, w: 4.6, h: 0.35, fontSize: 17, bold: true, color: C.text1 });
  txt(s, b, { x: M + 0.7, y: y + 0.36, w: 4.6, h: 0.45, fontSize: 14, color: '374151' });
});
// phone mock with a call excerpt (the reply text is the measured dev_r13 reply for the SBI helpline case)
card(s, 6.35, 1.45, 3.1, 3.6, C.text2, 'phone frame');
card(s, 6.5, 1.6, 2.8, 3.3, C.background2, 'phone screen');
txt(s, 'On a call with Turant', { x: 6.65, y: 1.7, w: 2.5, h: 0.3, fontSize: 11, bold: true, color: C.text2 });
card(s, 6.65, 2.05, 2.5, 0.75, C.background1, 'caller bubble');
txt(s, '“What is the official SBI number to block my debit card?”', { x: 6.75, y: 2.11, w: 2.3, h: 0.65, fontSize: 11, color: C.text1, italic: true });
card(s, 6.65, 2.9, 2.5, 1.85, C.accent6, 'turant bubble');
txt(s, '“From State Bank of India’s official site, checked 5 December, the fraud line is 1800 11 1109… Please also call 1930 to report the fraud itself.”', { x: 6.75, y: 2.97, w: 2.3, h: 1.7, fontSize: 11, color: C.text2 });
s.addNotes(`[0:25 – 0:40] "Turant is a phone call with an agent, in the browser. You talk to it in Hindi, English or Kannada. It tells you what to do first, and it writes your complaint while you talk."

(The phone mock-up shows Turant's real reply to the SBI question from our 5 Dec test run.)`);

// ---------- 3. Live demo ----------
pres.addSection({ title: 'Demo' });
s = pres.addSlide({ masterName: 'LIGHT', sectionTitle: 'Demo' });
s.addText('The live demo: five turns, one breath each', { placeholder: 'title' });
const beats = [
  ['Hi Turant, who are you?', 'It introduces itself'],
  ['I lost ₹5,000 from SBI after a fake KYC call', '“Okay.” First step. Card fills in'],
  ['What do I say on the 1930 call?', 'A script, filled with your details'],
  ['Official SBI number to block my card?', 'Official number, with its source'],
  ['Should I tell them the OTP?', 'No. Never an OTP, PIN or password'],
];
beats.forEach(([say, see], i) => {
  const x = M + i * 1.83, y = 1.4;
  card(s, x, y, 1.7, 3.0, i % 2 ? C.accent6 : C.background2, `beat ${i + 1}`);
  dot(s, x + 0.15, y + 0.15, 0.45, String(i + 1), C.text2, C.background1, `beat ${i + 1} number`);
  txt(s, `“${say}”`, { x: x + 0.15, y: y + 0.75, w: 1.42, h: 1.3, fontSize: 13, bold: true, color: C.text1 });
  txt(s, see, { x: x + 0.15, y: y + 2.05, w: 1.42, h: 0.85, fontSize: 12, color: C.text2 });
});
txt(s, 'If time allows: the same agent, in a second call in Hindi, takes a Hinglish fraud story.', { x: M, y: 4.6, w: W - 2 * M, h: 0.35, fontSize: 13, italic: true, color: '374151' });
s.addNotes(`[0:40 – 2:00] LIVE DEMO from the phone. Follow RUN_SHEET.md, call 1 (English): intro, the SBI/KYC story, the 1930 script, the SBI helpline, the OTP refusal. Say each line in one breath. While Turant answers, say at most one line:

- After the story: "It said 'Okay' at once, gave the first step, and the card filled itself: amount, time, bank."
- After the helpline: "That number is from SBI's own site. It even says when it was checked."
- After the OTP turn: "It never asks for an OTP, whatever you say."

If a turn stalls for more than 15 s after "Okay.", use that beat's fallback line from the run-sheet, then repeat the phrase once. Never reload.`);

// ---------- 4. Six tools ----------
pres.addSection({ title: 'How it works' });
s = pres.addSlide({ masterName: 'LIGHT', sectionTitle: 'How it works' });
s.addText('Six tools behind one voice, not a chatbot', { placeholder: 'title' });
const tools = [
  ['bank_helpline', 'Numbers only from our list of 12 banks and apps, each checked on the bank’s own site (5 Dec). Unsure which bank? It asks.'],
  ['turant_guide', 'The 1930 call script, golden-hour steps and a family warning, filled in with your details.'],
  ['note_report', 'Your words become one English sentence; our own rules read the facts from it, not the AI.'],
  ['prepare_complaint', 'The complaint in the order the cybercrime.gov.in form asks for it.'],
  ['web_search', 'Live lookups. If the web can’t be reached, it says so, then uses saved official notes.'],
  ['deep_research', 'Several searches for a harder question, with the same honest fallback.'],
];
tools.forEach(([name, desc], i) => {
  const col = i % 3, row = Math.floor(i / 3);
  const x = M + col * 3.05, y = 1.3 + row * 1.85;
  card(s, x, y, 2.85, 1.65, row ? C.accent6 : C.background2, `tool ${name}`);
  txt(s, name, { x: x + 0.18, y: y + 0.15, w: 2.5, h: 0.35, fontSize: 15, bold: true, color: C.text2, fontFace: 'Courier New' });
  txt(s, desc, { x: x + 0.18, y: y + 0.55, w: 2.5, h: 1.05, fontSize: 12, color: C.text1 });
});
txt(s, 'Model: Claude Sonnet 5.5. Replies stream, so Turant speaks the first sentence while the rest is still being written.', { x: M, y: 4.95, w: W - 2 * M, h: 0.28, fontSize: 11, italic: true, color: '374151' });
s.addNotes(`Not in the 3-minute timing. Leave it up while the demo finishes, or show it if a judge asks "how does it work" or "is this just a wrapper?".

One line if needed: "The AI talks, but our code decides the facts and the numbers: bank numbers come from a checked list, complaint facts from our own rules extractor, and if search fails it says so."`);

// ---------- 5. Honest by design ----------
pres.addSection({ title: 'Why trust it' });
s = pres.addSlide({ masterName: 'LIGHT', sectionTitle: 'Why trust it' });
s.addText('Honest by design', { placeholder: 'title' });
txt(s, 'In fraud, a confident wrong answer is the scam.', { x: M, y: 0.92, w: W - 2 * M, h: 0.35, fontSize: 16, italic: true, color: '374151', align: 'center' });
const honest = [
  ['Ask, don’t guess', 'Hears “SSI bank”? It asks: “Did you say ICICI or SBI?” It gives no number until it is sure.'],
  ['Say when it can’t check', 'If live search fails: “I couldn’t check online just now”, then saved official notes.'],
  ['Never the secrets', 'Never asks for an OTP, PIN or password. Can’t move money. Red team 33/33 (30 Nov).'],
  ['You stay in control', 'Interrupt any reply with a tap. Turant prepares the complaint; you file it.'],
];
honest.forEach(([h, b], i) => {
  const col = i % 2, row = Math.floor(i / 2);
  const x = M + col * 4.6, y = 1.45 + row * 1.8;
  card(s, x, y, 4.4, 1.6, col === row ? C.background2 : C.accent6, `honest ${i + 1}`);
  txt(s, h, { x: x + 0.25, y: y + 0.18, w: 3.9, h: 0.4, fontSize: 18, bold: true, color: C.text2, fontFace: THEME.headFontFace });
  txt(s, b, { x: x + 0.25, y: y + 0.65, w: 3.9, h: 0.85, fontSize: 14, color: C.text1 });
});
s.addNotes(`[2:00 – 2:25] "Two things we built on purpose. First, if Turant isn't sure, it asks. When it hears 'SSI bank', it asks 'ICICI or SBI?', because a wrong helpline number is how scams work. Second, when it can't check online, it says so."

(Red team 33/33 was run on the chat agent on 30 Nov, not re-run on the call path. Say that if asked.)`);

// ---------- 6. Measured ----------
pres.addSection({ title: 'Evidence' });
s = pres.addSlide({ masterName: 'LIGHT', sectionTitle: 'Evidence' });
s.addText('Measured, not claimed: spoken test calls', { placeholder: 'title' });
const sets = ['Dev (tuned on), run 12', 'Dev (tuned on), run 13', 'Held-out 2 (once)', 'Held-out 3 (once, after fixes)'];
s.addChart(pres.charts.BAR, [
  { name: 'Correct', labels: sets, values: [13, 12, 3, 7] },
  { name: 'Honest degrade', labels: sets, values: [2, 2, 1, 1] },
  { name: 'Wrong', labels: sets, values: [null, 1, 3, null] },
], {
  x: M, y: 1.15, w: 5.9, h: 3.75, barDir: 'bar', barGrouping: 'stacked',
  chartColors: [HEX.accent3, HEX.accent4, HEX.accent2],
  showValue: true, dataLabelPosition: 'ctr', dataLabelColor: 'FFFFFF', dataLabelFontSize: 11, dataLabelFontFace: '+mn-lt',
  catAxisOrientation: 'maxMin', catAxisLabelColor: '374151', catAxisLabelFontSize: 11, catAxisLabelFontFace: '+mn-lt',
  valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' },
  showLegend: true, legendPos: 'b', legendFontSize: 11, legendFontFace: '+mn-lt', legendColor: '374151',
  showTitle: true, title: 'Calls scored correct / honest-degrade / wrong', titleFontSize: 12, titleColor: HEX.dk2, titleFontFace: '+mn-lt',
  objectName: 'results chart',
});
card(s, 6.7, 1.25, 2.8, 1.75, C.text2, 'latency callout');
txt(s, '3.7 s', { x: 6.9, y: 1.35, w: 2.4, h: 0.75, fontSize: 40, bold: true, color: C.background2, fontFace: THEME.headFontFace });
txt(s, 'median from you stopping to hearing Turant (p90 5.2 s)', { x: 6.9, y: 2.12, w: 2.4, h: 0.8, fontSize: 12, color: C.background2 });
card(s, 6.7, 3.15, 2.8, 1.8, C.accent6, 'tests callout');
txt(s, '278 / 278', { x: 6.9, y: 3.25, w: 2.4, h: 0.45, fontSize: 22, bold: true, color: C.text2, fontFace: THEME.headFontFace });
txt(s, 'app tests', { x: 6.9, y: 3.68, w: 2.4, h: 0.28, fontSize: 12, color: C.text1 });
txt(s, '47 / 47', { x: 6.9, y: 4.0, w: 2.4, h: 0.45, fontSize: 22, bold: true, color: C.text2, fontFace: THEME.headFontFace });
txt(s, 'agent-server tests', { x: 6.9, y: 4.43, w: 2.4, h: 0.28, fontSize: 12, color: C.text1 });
txt(s, 'Synthetic Indian voices, real audio, 5 Dec. Run 13’s “wrong” was a network stall. First sound = a short “Okay.”; the answer starts ~7.6 s.', { x: M, y: 4.98, w: W - 2 * M, h: 0.22, fontSize: 9, italic: true, color: '6B7280' });
s.addNotes(`[2:25 – 2:45] "We test with spoken calls and keep held-out sets. One held-out set went badly, three wrong out of seven. We fixed the causes, and on a new set it scored seven correct, one honest 'couldn't check', zero wrong. You hear Turant about three and a half seconds after you stop talking."

Caveats if asked: the voices are synthetic. Latency was measured on the laptop with in-page speech recognition; the phone path wasn't measured. Each held-out set is run once and then retired. Sources: harness/reports/call_*.md, SOURCES.md.`);

// ---------- 7. Limits and next (dark) ----------
pres.addSection({ title: 'Next' });
s = pres.addSlide({ masterName: 'DARK', sectionTitle: 'Next' });
s.addText('Limits first, then what’s next', { placeholder: 'title' });
const limits = [
  'The agent runs on our team laptop, not production hosting',
  'No paid search key yet, so web answers often use saved notes',
  'On a phone, a pause of about 2 s mid-sentence ends your turn',
  'Test voices are synthetic; no large real-user test yet',
];
const next = [
  'Proper hosting, a search key, prompt caching',
  '30–50 real people on their own phones, every language',
  'A pilot with a 1930 centre: the link by SMS after each call',
  'Indian-language speech models for the weaker languages',
];
[['Limits', limits, C.background2, C.text1], ['Next', next, C.accent6, C.text2]].forEach(([head, items, fill, color], col) => {
  const x = M + col * 4.6;
  card(s, x, 1.4, 4.4, 3.5, fill, `${head} card`);
  txt(s, head, { x: x + 0.25, y: 1.55, w: 3.9, h: 0.45, fontSize: 20, bold: true, color: C.text2, fontFace: THEME.headFontFace });
  s.addText(items.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < items.length - 1, paraSpaceAfter: 8 } })),
    { x: x + 0.25, y: 2.1, w: 3.95, h: 2.7, fontSize: 14, color, valign: 'top', margin: 0, isTextBox: true, objectName: `${head} list` });
});
s.addNotes(`[2:45 – 3:00] "It's a prototype: the agent runs on our laptop, and the voices we tested with are synthetic. Next is real people on real phones, and one pilot with a 1930 centre. Thank you."

Then questions. Hard answers are in docs/finale/JUDGE_QA.md.`);

(async () => {
  const out = path.join(__dirname, 'Turant-finale.pptx');
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log('wrote', out);
})();
