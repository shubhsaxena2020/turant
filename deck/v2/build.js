// Turant finale deck v2: 9 slides, picture-first. Run with NODE_PATH = global npm root + ppt-skill node_modules.
const path = require('path');
const pptxgen = require('pptxgenjs');
const React = require('react');
const RDS = require('react-dom/server');
const sharp = require('sharp');
const fa = require('react-icons/fa');
const { applyTheme } = require('C:/Users/shubh/.claude/skills/pptx/scripts/apply_theme.js');

const DIR = __dirname;
const A = (f) => path.join(DIR, 'assets', f);
const MOCK = path.join(DIR, 'mockups');
const OUT = path.join(DIR, 'Turant-finale.pptx');

const HEX = {
  ink: '16131F', ink2: '241F33', line: '3A3350', cream: 'F6F1E9', paper: 'FFFDF7',
  ember: 'FF5A36', lilac: 'D9C7FF', mint: '6FD3B8', amber: 'FFC857', muted: '8E86A8', soft: 'B9B2C9', violet: '8A6CE0', body: '4A4458',
};
const THEME = {
  name: 'Turant Ink and Paper', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: HEX.ink, lt1: HEX.cream, dk2: HEX.ink2, lt2: HEX.soft, accent1: HEX.ember, accent2: HEX.lilac, accent3: HEX.mint, accent4: HEX.amber, accent5: HEX.muted, accent6: HEX.line, hlink: HEX.ember, folHlink: HEX.violet },
};

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5
pres.author = 'Shubh Saxena';
pres.title = 'Turant: India Runs on Voice finale';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

const footer = (dark) => [
  { text: { text: 'TURANT', options: { x: 0.6, y: 7.0, w: 2, h: 0.3, fontSize: 10, bold: true, color: C.accent1, charSpacing: 3, margin: 0 } } },
  { text: { text: 'India Runs on Voice · Finale · 13 Dec 2026', options: { x: 7.6, y: 7.0, w: 4.6, h: 0.3, fontSize: 9.5, color: dark ? C.accent5 : C.text2, align: 'right', margin: 0 } } },
];
pres.defineSlideMaster({ title: 'DARK', background: { color: HEX.ink }, objects: footer(true), slideNumber: { x: 12.35, y: 7.0, w: 0.4, h: 0.3, fontSize: 9.5, color: HEX.muted } });
pres.defineSlideMaster({ title: 'LIGHT', background: { color: HEX.cream }, objects: footer(false), slideNumber: { x: 12.35, y: 7.0, w: 0.4, h: 0.3, fontSize: 9.5, color: HEX.body } });
pres.defineSlideMaster({ title: 'BLANK', background: { color: HEX.ink } });

const secs = new Set();
function add(master, title) { if (!secs.has(title)) { pres.addSection({ title }); secs.add(title); } return pres.addSlide({ masterName: master, sectionTitle: title }); }
const T = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, fontFace: 'Calibri', fontSize: 16, valign: 'top', ...o });
const H = (s, text, o) => T(s, text, { fontFace: 'Cambria', bold: true, fontSize: 34, ...o });
const iconCache = {};
async function icon(name, color) {
  const k = name + color;
  if (!iconCache[k]) {
    const svg = RDS.renderToStaticMarkup(React.createElement(fa[name], { color: '#' + color, size: '256' }));
    iconCache[k] = 'image/png;base64,' + (await sharp(Buffer.from(svg)).png().toBuffer()).toString('base64');
  }
  return iconCache[k];
}
async function badge(s, name, x, y, d, fill, fg) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: 'none' } });
  const p = d * 0.25;
  s.addImage({ data: await icon(name, fg), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p });
}
function panel(s, x, y, w, h, fill, stroke) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12,
    fill: { color: fill }, line: stroke ? { color: stroke, width: 1 } : { type: 'none' } });
}
function tag(s, text, x = 0.6, y = 0.54, color = HEX.ember) {
  T(s, text, { x, y, w: 12.7 - x, h: 0.34, fontSize: 14, bold: true, charSpacing: 1.5, color });
}
function title(s, text, dark = false) {
  H(s, text, { x: 0.6, y: 0.98, w: 12.13, h: 0.82, fontSize: 32, color: dark ? HEX.cream : HEX.ink });
}
function rule(s, x, y, w, color) {
  s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color, width: 1.25 } });
}
async function detail(s, file, top, height, x, y, w, altText) {
  // Native pixels from the supplied 786 × 1572 design export. Keep the UI at its original aspect ratio.
  const crop = { left: 20, top, width: 746, height };
  const png = await sharp(path.join(MOCK, file)).extract(crop).png().toBuffer();
  s.addImage({ data: 'image/png;base64,' + png.toString('base64'), x, y, w, h: w * crop.height / crop.width, altText });
}

(async () => {
  // 1. Cover
  {
    const s = add('BLANK', 'Opening');
    s.addImage({ path: A('hero.png'), x: 2.08, y: 0, w: 11.25, h: 7.5, altText: 'Illustration of an older woman speaking into her phone' });
    s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 6.12, h: 7.5, fill: { color: HEX.ink }, line: { type: 'none' } });
    T(s, 'TURANT', { x: 0.7, y: 0.68, w: 4.8, h: 0.5, fontSize: 21, bold: true, color: HEX.ember, charSpacing: 4 });
    H(s, 'Lost money to a scam?\nJust say what happened.', { x: 0.7, y: 1.65, w: 5.13, h: 2.4, fontSize: 36, color: HEX.cream });
    T(s, 'Turant turns your story into a call script and a complaint you can check before filing.', { x: 0.7, y: 4.04, w: 5.05, h: 1.1, fontSize: 21, color: HEX.cream });
    T(s, 'turant-app.vercel.app', { x: 0.7, y: 5.65, w: 5, h: 0.38, fontSize: 16, color: HEX.lilac, hyperlink: { url: 'https://turant-app.vercel.app' } });
    T(s, 'Shubh Saxena  ·  Scaler × Wispr Flow\nIndia Runs on Voice  ·  Finale', { x: 0.7, y: 6.47, w: 5.2, h: 0.68, fontSize: 13.5, color: HEX.soft });
    s.addNotes('Imagine your mother sees a debit she did not make. She knows what happened. With Turant she can say it in her own words, then check a script and a complaint. She decides when to call and file. Presenter reference: https://github.com/shubhsaxena2020/turant');
  }

  // 2. First user and size of the problem
  {
    const s = add('LIGHT', 'Problem and market');
    s.addImage({ path: A('moment.png'), x: 0, y: 0, w: 4.55, h: 6.83, altText: 'Illustration of a person seeing an unexpected debit alert' });
    tag(s, 'THE FIRST USER', 5.05, 0.54, HEX.body);
    H(s, 'An older UPI user spots a debit they don’t recognise.', { x: 5.05, y: 1.02, w: 7.65, h: 1.36, fontSize: 31, color: HEX.ink });
    T(s, 'They need to tell the bank and the 1930 helpline what happened.', { x: 5.05, y: 2.58, w: 7.55, h: 0.85, fontSize: 23, italic: true, color: HEX.body });
    rule(s, 5.05, 3.62, 7.55, 'C9BEAF');
    H(s, '₹22,495 crore', { x: 5.05, y: 3.94, w: 7.55, h: 0.87, fontSize: 47, color: HEX.ink });
    T(s, 'reported lost across 24 lakh financial-fraud complaints in India in 2025.', { x: 5.05, y: 4.96, w: 7.38, h: 0.83, fontSize: 21, color: HEX.ink });
    T(s, 'Seniors accounted for about 18% of reported losses.', { x: 5.05, y: 5.93, w: 7.6, h: 0.4, fontSize: 17, bold: true, color: HEX.body });
    T(s, 'Ministry of Home Affairs · Rajya Sabha replies, 2026', { x: 5.05, y: 6.48, w: 7.5, h: 0.3, fontSize: 12.5, color: HEX.body });
    s.addNotes('Our first user is an older UPI user who can describe one unfamiliar debit in Hindi or Hinglish. The national figures cover all reported financial fraud, across 24,02,579 complaints in 2025. About 4% of complaints and about 18% of reported losses concerned seniors. These are stakes, not our customer count. Sources: MHA Rajya Sabha Q.1341, 11 Feb 2026, https://www.dynamitenews.com/national/cyber-frauds-mount-to-rs22495-crore-in-2025-over-rs8000-crore-saved-through-rapid-response-system and senior breakdown, https://thenewsmill.com/2026/08/over-1-lakh-senior-citizens-and-4-63-lakh-women-report-rs-7769-crore-cyber-fraud-in-2025/');
  }

  // 3. Public evidence
  {
    const s = add('LIGHT', 'Problem and market');
    tag(s, 'PUBLIC SURVEY AND PUBLISHED INTERVIEW', 0.6, 0.54, HEX.body);
    title(s, 'Many affected families said they filed no complaint');
    s.addChart(pres.charts.DOUGHNUT, [{ name: 'Filed no complaint', labels: ['No complaint', 'Other responses'], values: [51, 49] }], {
      x: 0.55, y: 2.18, w: 2.65, h: 2.65, holeSize: 78, chartColors: [HEX.ember, 'E3DCCF'],
      showLegend: false, showValue: false, showPercent: false, showLabel: false, dataBorder: { pt: 0, color: HEX.cream } });
    H(s, '51%', { x: 0.55, y: 3.07, w: 2.65, h: 0.75, fontSize: 40, align: 'center', color: HEX.ink });
    T(s, 'of surveyed families who experienced UPI fraud said they filed no complaint.', { x: 3.28, y: 2.42, w: 3.15, h: 2.3, fontSize: 22, bold: true, color: HEX.ink });
    T(s, 'LocalCircles · June 2025\nAsked about fraud in the previous three years.', { x: 0.76, y: 5.1, w: 5.4, h: 0.86, fontSize: 16, color: HEX.body });
    panel(s, 6.82, 1.99, 5.87, 4.45, HEX.ink);
    s.addImage({ data: await icon('FaQuoteLeft', HEX.ember), x: 7.21, y: 2.38, w: 0.56, h: 0.48 });
    H(s, 'Officers “say they are working on your case but don’t get back for months.”', { x: 7.21, y: 3.03, w: 5.04, h: 1.9, fontSize: 25, color: HEX.cream });
    T(s, 'Jane, 62, Delhi NCR · digital-arrest victim\nInterviewed by The Quint, April 2025', { x: 7.21, y: 5.22, w: 5.0, h: 0.85, fontSize: 16, color: HEX.lilac });
    s.addNotes('The left side is a public survey. The right side is a separate published account of follow-up after a digital-arrest scam. Neither is a Turant interview. The survey asks people about themselves or their families. Its 32,000+ responses across questions are not the denominator for the 51%. Our own interviews are planned for the pilot. Survey: https://www.localcircles.com/a/press/page/upi-fraud-complaint . Interview: https://www.thequint.com/amp/story/news/digital-arrest-victims-lost-crores-left-to-fend-for-themselves');
  }

  // 4. Competitive edge and official handoffs
  {
    const s = add('DARK', 'Edge and adoption');
    tag(s, 'WHY USE TURANT?');
    title(s, 'One checked account for the bank, helpline and portal', true);
    panel(s, 0.6, 2.0, 5.26, 3.82, HEX.cream);
    await badge(s, 'FaMicrophone', 0.96, 2.37, 0.77, HEX.ember, HEX.ink);
    T(s, 'A spoken account', { x: 1.92, y: 2.47, w: 3.6, h: 0.47, fontSize: 22, bold: true, color: HEX.ink });
    T(s, 'Say the bank name in English and describe the debit in Hindi. Check the amount once.', { x: 0.99, y: 3.42, w: 4.52, h: 1.42, fontSize: 23, color: HEX.ink });
    s.addShape(pres.shapes.RIGHT_ARROW, { x: 6.05, y: 3.55, w: 0.65, h: 0.55, fill: { color: HEX.ember }, line: { type: 'none' } });
    const handoffs = [
      ['FaUniversity', 'Your bank', 'Official contact and a dispute letter'],
      ['FaHeadset', '1930 helpline', 'A script you can read aloud on the call'],
      ['FaFileAlt', 'cybercrime.gov.in', 'Draft text to review and file yourself'],
    ];
    for (const [i, [symbol, name, output]] of handoffs.entries()) {
      const y = 2.0 + i * 1.31;
      panel(s, 6.95, y, 5.75, 1.2, HEX.ink2, HEX.line);
      await badge(s, symbol, 7.15, y + 0.25, 0.7, HEX.line, HEX.cream);
      T(s, name, { x: 8.08, y: y + 0.12, w: 4.42, h: 0.4, fontSize: 20, bold: true, color: HEX.cream });
      T(s, output, { x: 8.08, y: y + 0.62, w: 4.42, h: 0.46, fontSize: 16, color: HEX.soft });
    }
    T(s, 'Chat can suggest what to say. Turant carries your corrections into each script and letter.', { x: 0.68, y: 6.19, w: 12.0, h: 0.51, fontSize: 20, color: HEX.lilac });
    s.addNotes('Banks, the national helpline and the government portal remain the reporting destinations. A general chat assistant can suggest steps. Here the caller can check the source and date of a bank number, correct the debit, and reuse the current case in a script or letter. Only the bank can confirm a block. The person places a call or files on the official channel.');
  }

  // 5. Design proposal and explicit live-demo handoff
  {
    const s = add('LIGHT', 'Product');
    tag(s, 'INTERFACE DESIGN', 0.6, 0.54, HEX.body);
    title(s, 'What you can check before you call or file');
    panel(s, 8.84, 0.40, 3.88, 0.49, HEX.ink);
    T(s, 'Design mockups, not the shipped app', { x: 8.9, y: 0.44, w: 3.76, h: 0.36, fontSize: 14, bold: true, color: HEX.cream, align: 'center', valign: 'mid' });
    const screens = [
      ['03-listening.png', 359, 600, 'Check what Turant heard', 'Compare the transcript with the amount, bank and time.'],
      ['04-block-now.png', 494, 552, 'Check whom you’re calling', 'The bank number has a source and a date. You place the call.'],
      ['06-complaint.png', 445, 552, 'Review one field at a time', 'Read or copy the reference, including its leading zeros.'],
    ];
    for (const [i, [file, top, height, heading, caption]] of screens.entries()) {
      const x = 0.6 + i * 4.13;
      T(s, heading, { x, y: 1.97, w: 3.87, h: 0.65, fontSize: 19.5, bold: true, color: HEX.ink });
      panel(s, x, 2.64, 3.85, 3.10, 'FFFFFF', 'CFC6B8');
      await detail(s, file, top, height, x + 0.075, 2.70 + (600 - height) * 3.7 / 1492, 3.7, heading + ' (detail from a design mockup)');
      T(s, caption, { x, y: 5.88, w: 3.85, h: 0.68, fontSize: 17, color: HEX.body });
    }
    T(s, 'LIVE DEMO NEXT', { x: 0.6, y: 6.62, w: 12.1, h: 0.32, fontSize: 14, bold: true, charSpacing: 1.6, color: HEX.body });
    s.addNotes('These are enlarged details from proposed design mockups. Switch to the live phone now. Use the fictional SBI story from DEMO_SCRIPT: “Twelve thousand rupees were debited from my SBI account. I clicked a link twenty minutes ago.” Show Block now, Read block script and the official bank source. Open the 1930 dialer and press Back without calling. In the guide show Incident description and Read field. For the laptop switch, announce a separate fictional receipt. Show the payment route, the beneficiary bank named on the receipt and the resulting letter. Do not submit a complaint. If speech fails, type the same account. If the assistant drops, use the loaded guided tab. Identify any prepared case when switching. Return to slide 6.');
  }

  // 6. Model boundary, product engineering and frozen synthetic evaluation
  {
    const s = add('DARK', 'Technical depth');
    s.addImage({ path: A('waves.png'), x: 0, y: 0, w: 13.333, h: 7.5, transparency: 87, altText: 'Sound wave texture' });
    tag(s, 'VOICE AND ENGINEERING');
    title(s, 'How Turant turns speech into a complaint draft', true);
    const flow = [
      ['FaMicrophone', 'Models we use', 'Whisper transcribes. Claude handles online conversation.', false],
      ['FaCogs', 'Turant’s rules', 'Extract the amount, bank, time and transaction reference.', true],
      ['FaFileAlt', 'Case on the phone', 'Save each revision and prevent copying an outdated letter.', true],
      ['FaVolumeUp', 'Spoken review', 'Read the script or a field aloud so the caller can check it.', true],
    ];
    for (const [i, [symbol, name, body, built]] of flow.entries()) {
      const x = 0.6 + i * 3.12;
      panel(s, x, 2.00, 2.78, 2.58, built ? HEX.cream : HEX.ink2, built ? null : HEX.line);
      await badge(s, symbol, x + 0.18, 2.2, 0.54, built ? HEX.ember : HEX.line, built ? HEX.ink : HEX.cream);
      T(s, name, { x: x + 0.18, y: 2.88, w: 2.45, h: 0.43, fontSize: 19, bold: true, color: built ? HEX.ink : HEX.cream });
      T(s, body, { x: x + 0.18, y: 3.43, w: 2.43, h: 1.0, fontSize: 16.5, color: built ? HEX.body : HEX.soft });
      if (i < flow.length - 1) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.82, y: 3.12, w: 0.25, h: 0.26, fill: { color: HEX.lilac }, line: { type: 'none' } });
    }
    H(s, '72%', { x: 0.66, y: 4.94, w: 2.2, h: 1.05, fontSize: 52, color: HEX.mint });
    T(s, 'of in-browser test runs got every field right.', { x: 2.85, y: 4.99, w: 9.75, h: 0.55, fontSize: 22, bold: true, color: HEX.cream });
    T(s, 'Frozen synthetic speech test · 42 new sentences · 7 languages · 174 runs', { x: 2.85, y: 5.66, w: 9.68, h: 0.68, fontSize: 17, color: HEX.soft });
    rule(s, 0.6, 6.32, 12.1, HEX.line);
    T(s, '562 app tests (vitest)   ·   100 brain tests', { x: 0.6, y: 6.47, w: 12.1, h: 0.42, fontSize: 17, bold: true, color: HEX.cream });
    s.addNotes('Whisper supplies transcription on the supported model paths. The conversational model can prompt or restate the story. Our rules extract payment fields, our case store saves revisions, and our interface connects text-to-speech to the current script or field. A corrected case prevents copying a superseded letter. The speech and conversation models and synthesis voices are external components. The case lives on the phone. Online paths can send audio or words for processing. Blind set 3 in harness/JOURNAL.md: 42 new sentences in seven languages, synthetic voices, 174 in-page runs. Fully correct means all fields correct with no extras. Server Whisper large-v3 scored 65% on its separate 174 runs. For the distinct app-level browser bench, harness/SCORECARD.md reports 19/40 confirmed fictional reports correct on all required fields and 17/40 exact. These measures answer different questions. The app and brain counts are the finale figures supplied for this review.');
  }

  // 7. Adoption hypothesis
  {
    const s = add('LIGHT', 'Edge and adoption');
    tag(s, 'PROPOSED ADOPTION TEST', 0.6, 0.54, HEX.body);
    title(s, 'Would people finish a report on their own phone?');
    panel(s, 0.6, 1.99, 5.25, 4.57, HEX.ink);
    T(s, 'RECRUITMENT TARGET', { x: 0.99, y: 2.41, w: 4.5, h: 0.38, fontSize: 15, bold: true, charSpacing: 1.4, color: HEX.lilac });
    H(s, '30–50', { x: 0.95, y: 2.99, w: 4.45, h: 1.04, fontSize: 59, color: HEX.cream });
    T(s, 'participants, including seniors, each trying one supervised report.', { x: 0.99, y: 4.42, w: 4.36, h: 1.35, fontSize: 23, color: HEX.cream });
    const stages = [
      ['FaHandshake', 'Recruit through a trusted contact', 'Ask a district cyber cell or 1930 centre to invite people to opt in.'],
      ['FaMicrophone', 'Observe the first attempt', 'Can someone tell the story in Hindi or Hinglish and correct what Turant heard?'],
      ['FaClipboardCheck', 'Measure completion', 'Record time to a checked report and whether it includes the transaction reference.'],
    ];
    for (const [i, [symbol, name, body]] of stages.entries()) {
      const y = 2.04 + i * 1.55;
      await badge(s, symbol, 6.22, y + 0.1, 0.68, i === 0 ? HEX.ember : HEX.ink, HEX.cream);
      T(s, name, { x: 7.14, y, w: 5.54, h: 0.47, fontSize: 20.5, bold: true, color: HEX.ink });
      T(s, body, { x: 7.14, y: y + 0.51, w: 5.5, h: 0.94, fontSize: 17, color: HEX.body });
    }
    s.addNotes('Recruitment depends on a partner agreeing to help. We have no signed distribution partner and no measured adoption yet. One attempt per recruited participant would give 30–50 attempts, not 30–50 completed reports. Watch people on their own phones and record completion, elapsed time and missing transaction references. A trusted referral channel is a hypothesis to test.');
  }

  // 8. Operational fallbacks and remaining unknowns
  {
    const s = add('DARK', 'Risks');
    tag(s, 'RISKS AND FALLBACKS');
    title(s, 'What happens when a step fails?', true);
    const rows = [
      ['AI unavailable', 'Continue in the guided flow once the app has loaded.'],
      ['Speech misheard', 'Type the detail or tap to correct it.'],
      ['Wrong payment details', 'Correct the debit and reopen the updated draft.'],
      ['Dialer fails to open', 'Read the script and dial the number manually.'],
      ['Delivery unavailable', 'Use the dialer or share the reviewed letter yourself.'],
    ];
    for (const [i, [risk, fallback]] of rows.entries()) {
      const y = 2.0 + i * 0.86;
      rule(s, 0.62, y, 8.38, HEX.line);
      T(s, risk, { x: 0.63, y: y + 0.15, w: 2.84, h: 0.57, fontSize: 17, bold: true, color: HEX.cream });
      T(s, fallback, { x: 3.53, y: y + 0.14, w: 5.42, h: 0.65, fontSize: 16.5, color: HEX.soft });
    }
    panel(s, 9.25, 1.98, 3.46, 4.33, HEX.cream);
    T(s, 'Still to measure', { x: 9.55, y: 2.32, w: 2.91, h: 0.56, fontSize: 21, bold: true, color: HEX.ink });
    const unknowns = ['Accuracy across phones and accents', 'Cost per completed case', 'Time until the bank responds'];
    unknowns.forEach((line, i) => {
      const y = 3.13 + i * 0.96;
      s.addShape(pres.shapes.OVAL, { x: 9.56, y: y + 0.1, w: 0.10, h: 0.10, fill: { color: HEX.ember }, line: { type: 'none' } });
      T(s, line, { x: 9.84, y, w: 2.54, h: 0.81, fontSize: 17.5, color: HEX.ink });
    });
    T(s, 'Email uses a local outbox. Automated calls run in a simulator. The practice portal stops at preview.', { x: 0.62, y: 6.44, w: 12.08, h: 0.42, fontSize: 16, bold: true, color: HEX.lilac });
    s.addNotes('The guided path can continue after the app has loaded. If recognition fails, in-page Whisper depends on a cached or downloadable model. Typing and tapping are the immediate alternatives. If an amount or debit is ambiguous, ask the person to review it. If automated delivery is unavailable, the user can copy the letter or open the dialer. Email uses a local outbox, automated calls use an IVR simulator and the practice portal stops at preview. Keep OTP and PIN out of chat. The person handles any login challenge on the official channel. In the trial, log paid usage per completed report and cap paid calls while keeping the guided path available. Check the guide against the official portal if fields change.');
  }

  // 9. Ask and accountable next steps
  {
    const s = add('DARK', 'Ask');
    s.addImage({ path: A('waves.png'), x: 0, y: 0, w: 13.333, h: 7.5, transparency: 87, altText: 'Sound wave texture' });
    tag(s, 'THE ASK');
    H(s, 'Introduce us to a district cyber cell\nor a 1930 supervisor.', { x: 0.6, y: 1.04, w: 12.1, h: 1.65, fontSize: 37, color: HEX.cream });
    T(s, 'We’re seeking a host for a supervised trial and a mentor who knows bank disputes.', { x: 0.63, y: 2.88, w: 11.95, h: 0.72, fontSize: 21, color: HEX.lilac });
    panel(s, 0.6, 3.84, 12.1, 2.65, HEX.cream);
    T(s, 'PROPOSED FIRST 90 DAYS', { x: 0.96, y: 4.13, w: 11.41, h: 0.37, fontSize: 14, bold: true, charSpacing: 1.4, color: HEX.body });
    const timeline = [
      ['Weeks 1–4', 'Try the flow on real phones with seniors.'],
      ['Weeks 3–8', 'Run supervised reports if a local partner agrees.'],
      ['Weeks 6–12', 'Review completion, missing references and time to a checked report.'],
    ];
    timeline.forEach(([when, what], i) => {
      const x = 0.98 + i * 3.91;
      rule(s, x, 4.78, 3.46, 'CABFAF');
      s.addShape(pres.shapes.OVAL, { x, y: 4.7, w: 0.16, h: 0.16, fill: { color: HEX.ember }, line: { type: 'none' } });
      T(s, when, { x, y: 4.98, w: 3.55, h: 0.44, fontSize: 19, bold: true, color: HEX.ink });
      T(s, what, { x, y: 5.49, w: 3.5, h: 0.89, fontSize: 17, color: HEX.body });
    });
    s.addNotes('Ask for an introduction to a district cyber cell or a 1930 supervisor who can host an opt-in trial, and to a bank dispute mentor. The pilot would measure time to a checked report, completion and transaction-reference capture. Longer-term evaluation targets from the original plan, not observed results: report complete within one hour of the fraud, UTR captured in 70%+ of reports, 40%+ in a language other than English, 80%+ completion for users over 60. Gmail and carrier approval and Play Store release are future dependencies. End on the introduction request and leave this slide on screen.');
  }

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('wrote', OUT, pres.slides.length, 'slides');
})().catch((e) => { console.error(e); process.exit(1); });
