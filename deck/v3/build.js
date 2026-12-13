// Turant finale deck v3: visual-first, warm theme.
const path = require('path');
const pptxgen = require('pptxgenjs');
const React = require('react');
const RDS = require('react-dom/server');
const sharp = require('sharp');
const fa = require('react-icons/fa');
const { applyTheme } = require('C:/Users/shubh/.claude/skills/pptx/scripts/apply_theme.js');
const sizeOf = (f) => { const m = require('child_process').execFileSync('python', ['-c', `from PIL import Image;im=Image.open(r'${f}');print(im.size[0]/im.size[1])`]); return parseFloat(m.toString()); };

const IMG = (f) => path.join(__dirname, 'img', f);
const OUT = 'C:/Users/shubh/Desktop/Turant-finale/Turant-finale-v3.pptx';
const K = { esp: '37251D', cream: 'FBF6EF', ember: 'B83D14', lemb: 'FFAC79', apr: 'F7E5D5', mute: '8A6F60', white: 'FFFFFF', esp2: '4A3329' };
const THEME = { name: 'Turant Warm', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: K.esp, lt1: K.cream, dk2: K.esp2, lt2: K.apr, accent1: K.ember, accent2: K.lemb, accent3: K.mute, accent4: K.apr, accent5: K.esp2, accent6: K.cream, hlink: K.ember, folHlink: K.mute } };
const H = 'Cambria', B = 'Calibri';

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.author = 'Shubh Saxena';
pres.title = 'Turant: India Runs on Voice finale';
pres.theme = { headFontFace: H, bodyFontFace: B };

async function icon(name, color, size = 256) {
  const svg = RDS.renderToStaticMarkup(React.createElement(fa[name], { color: '#' + color, size }));
  const buf = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
  return 'image/png;base64,' + buf.toString('base64');
}
function T(s, text, o) { s.addText(text, Object.assign({ isTextBox: true, margin: 0, fontFace: B, color: K.esp, valign: 'top' }, o)); }
function head(s, text, dark, o = {}) { T(s, text, Object.assign({ x: 0.7, y: 0.5, w: 11.9, h: 0.9, fontFace: H, fontSize: 38, bold: true, color: dark ? K.cream : K.esp, valign: 'middle' }, o)); }
function kicker(s, text, dark) { T(s, text, { x: 0.7, y: 0.32, w: 8, h: 0.3, fontSize: 13, bold: true, charSpacing: 3, color: dark ? K.lemb : K.ember }); }
function phone(s, file, x, y, h, label, dark) {
  const ar = sizeOf(IMG(file)); const pad = 0.07; const ih = h - 2 * pad; const iw = ih * ar; const w = iw + 2 * pad;
  s.addShape(pres.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.22, fill: { color: dark ? '120B08' : '1E130E' }, line: { color: dark ? K.mute : K.esp2, width: 1 }, shadow: { type: 'outer', color: '000000', opacity: 0.25, blur: 10, offset: 3, angle: 90 } });
  s.addImage({ path: IMG(file), x: x + pad, y: y + pad, w: iw, h: ih });
  if (label) T(s, label, { x: x - 0.5, y: y + h + 0.1, w: w + 1, h: 0.35, align: 'center', fontSize: 14, bold: true, color: dark ? K.apr : K.esp });
  return w;
}
const bg = (s, c) => { s.background = { color: c }; };
const circ = async (s, ic, x, y, d, fill, col) => {
  s.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill, width: 0 } });
  const p = d * 0.5; s.addImage({ data: await icon(ic, col), x: x + (d - p) / 2, y: y + (d - p) / 2, w: p, h: p });
};
const arrow = async (s, x, y, w, col) => { s.addImage({ data: await icon('FaArrowRight', col), x, y, w, h: w }); };
const foot = (s, dark, n) => { T(s, 'TURANT  ·  India Runs on Voice finale', { x: 0.7, y: 7.05, w: 6, h: 0.25, fontSize: 10, color: dark ? K.mute : K.mute }); T(s, String(n), { x: 12.0, y: 7.05, w: 0.6, h: 0.25, fontSize: 10, align: 'right', color: K.mute }); };

(async () => {
  // 1 TITLE
  let s = pres.addSlide(); bg(s, K.esp);
  T(s, 'TURANT', { x: 0.8, y: 1.0, w: 6.5, h: 0.4, fontSize: 18, bold: true, charSpacing: 8, color: K.lemb });
  T(s, 'Lost money to a scam?', { x: 0.8, y: 1.7, w: 7.4, h: 1.0, fontFace: H, fontSize: 42, bold: true, color: K.cream });
  T(s, 'Just say what happened.', { x: 0.8, y: 2.7, w: 7.4, h: 1.45, fontFace: H, fontSize: 40, bold: true, italic: true, color: K.lemb });
  T(s, 'Voice-first help for the first hour after UPI or card fraud.', { x: 0.8, y: 4.35, w: 6.3, h: 0.8, fontSize: 22, color: K.apr });
  T(s, 'turant-app.vercel.app', { x: 0.8, y: 5.7, w: 6, h: 0.4, fontSize: 20, bold: true, color: K.cream });
  T(s, 'Shubh Saxena  ·  Scaler x Wispr Flow  ·  India Runs on Voice finale', { x: 0.8, y: 6.2, w: 7, h: 0.3, fontSize: 13, color: K.mute });
  phone(s, 'demo.png', 8.3, 0.9, 5.0, null, true);
  phone(s, 'prepare.png', 10.5, 1.7, 5.0, null, true);
  s.addNotes("Imagine your mother sees a debit she did not make. She knows what happened. With Turant she can say it in her own words, in her own language. Turant listens, pulls out the facts, tells her to block now, and writes the bank letter and the cybercrime complaint. She decides when to call and file. Nothing acts without her tap. It is live now at turant-app.vercel.app. Presenter reference: https://github.com/shubhsaxena2020/turant");

  // 2 PROBLEM
  s = pres.addSlide(); bg(s, K.cream); kicker(s, 'THE PROBLEM');
  head(s, 'Fraud is huge. Reporting is hard.');
  T(s, '₹22,495 crore', { x: 0.7, y: 1.7, w: 7.2, h: 1.4, fontFace: H, fontSize: 80, bold: true, color: K.ember, valign: 'middle' });
  T(s, 'reported lost to financial fraud in India, 2025', { x: 0.7, y: 3.15, w: 7, h: 0.45, fontSize: 22 });
  T(s, '24 lakh complaints  ·  seniors about 18% of losses', { x: 0.7, y: 3.65, w: 7, h: 0.4, fontSize: 18, color: K.mute });
  s.addShape(pres.ShapeType.roundRect, { x: 0.7, y: 4.5, w: 5.8, h: 1.55, rectRadius: 0.15, fill: { color: K.esp }, line: { color: K.esp, width: 0 } });
  T(s, '51%', { x: 0.95, y: 4.6, w: 2.0, h: 1.35, fontFace: H, fontSize: 60, bold: true, color: K.lemb, valign: 'middle' });
  T(s, 'of surveyed families hit by UPI fraud filed no complaint', { x: 3.0, y: 4.7, w: 3.3, h: 1.15, fontSize: 16, color: K.cream, valign: 'middle' });
  T(s, 'Source: MHA Rajya Sabha replies, 2026  ·  LocalCircles survey, Jun 2025', { x: 0.7, y: 6.5, w: 8, h: 0.3, fontSize: 11, color: K.mute });
  // first hour
  T(s, 'THE FIRST HOUR', { x: 8.4, y: 1.7, w: 4.3, h: 0.3, fontSize: 13, bold: true, charSpacing: 3, color: K.ember });
  const steps = [['FaMobileAlt', 'Sees a debit they did not make'], ['FaPhoneAlt', 'Calls the bank, then 1930'], ['FaFileAlt', 'Must write it all down'], ['FaHourglassHalf', 'Waits, unsure it worked']];
  for (let i = 0; i < 4; i++) {
    const y = 2.15 + i * 1.15;
    await circ(s, steps[i][0], 8.4, y, 0.8, i === 3 ? K.ember : K.esp, K.cream);
    T(s, steps[i][1], { x: 9.4, y, w: 3.3, h: 0.8, fontSize: 18, valign: 'middle' });
    if (i < 3) s.addShape(pres.ShapeType.line, { x: 8.8, y: y + 0.82, w: 0, h: 0.33, line: { color: K.mute, width: 1.5, dashType: 'dash' } });
  }
  foot(s, false, 2);
  s.addNotes("Our first user is an older UPI user who spots a debit they do not recognise and can describe it in Hindi or Hinglish. The national figures cover all reported financial fraud: Rs 22,495 crore across 24,02,579 complaints in 2025. About 4% of complaints and about 18% of reported losses concerned seniors. These are stakes, not our customer count. In a public LocalCircles survey from June 2025, 51% of surveyed families who experienced UPI fraud said they filed no complaint; it is a survey of families over three years, not a Turant interview, and our own interviews are planned for the pilot. A published account of a digital-arrest victim says officers promise to work on the case but do not get back for months. Sources: MHA Rajya Sabha Q.1341, 11 Feb 2026; The News Mill on seniors, Aug 2026; LocalCircles June 2025; The Quint April 2025.");

  // 3 WHAT TURANT DOES
  s = pres.addSlide(); bg(s, K.apr); kicker(s, 'WHAT TURANT DOES');
  head(s, 'Say it. Block it. Report it.');
  const flow = [['demo.png', '1  Speak', 'In your language'], ['prepare.png', '2  Facts', 'Amount, bank, time, UTR'], ['block.png', '3  Block now', 'Bank helpline + 1930'], ['complaint.png', '4  Letters', 'Bank dispute + complaint']];
  const ph = 4.3;
  for (let i = 0; i < 4; i++) {
    const x = 0.85 + i * 3.1;
    const w = phone(s, flow[i][0], x, 1.75, ph, null, false);
    T(s, flow[i][1], { x: x - 0.4, y: 6.15, w: w + 0.8, h: 0.4, align: 'center', fontFace: H, fontSize: 20, bold: true, color: K.ember });
    T(s, flow[i][2], { x: x - 0.4, y: 6.55, w: w + 0.8, h: 0.35, align: 'center', fontSize: 14 });
    if (i < 3) await arrow(s, x + w + 0.28, 3.65, 0.4, K.ember);
  }
  foot(s, false, 3);
  s.addNotes("Four steps. One: the person speaks, or types, in Hindi, Hinglish or English. Two: Turant reads back the facts it captured, the amount, bank, time and transaction reference, and the person corrects anything with a tap. Three: Block now. It shows the bank's official contact with its source and checked date, a script to read aloud, and opens the 1930 dialer. Only the bank can confirm a block and the person places the call. Four: Turant writes the bank dispute letter and the cybercrime complaint text. A correction is carried into every letter, and a saved correction prevents copying an outdated one. The case lives on the phone. These are screenshots of the live app.");

  // 4 AGENTS
  s = pres.addSlide(); bg(s, K.cream); kicker(s, 'FOUR AGENTS');
  head(s, 'Agents do the legwork. You tap.');
  const ag = [['FaLaptop', 'Fill the complaint', 'On cybercrime.gov.in', 'portal.png'], ['FaEnvelope', 'Email the bank', 'Your dispute letter', 'email.png'], ['FaPhoneAlt', 'Call the bank IVR', 'Waits on hold for you', 'call.png'], ['FaSearchDollar', 'Check public records', 'On the fraudster UPI', 'money.png']];
  for (let i = 0; i < 4; i++) {
    const x = 0.7 + i * 3.0, y = 1.65;
    s.addShape(pres.ShapeType.roundRect, { x, y, w: 2.75, h: 4.35, rectRadius: 0.15, fill: { color: K.white }, line: { color: K.apr, width: 1.5 } });
    await circ(s, ag[i][0], x + 0.2, y + 0.2, 0.7, K.ember, K.cream);
    T(s, ag[i][1], { x: x + 1.0, y: y + 0.15, w: 1.65, h: 0.8, fontFace: H, fontSize: 17, bold: true, valign: 'middle' });
    T(s, ag[i][2], { x: x + 0.2, y: y + 1.05, w: 2.4, h: 0.35, fontSize: 14, color: K.mute });
    // cropped screenshot window
    const f = IMG(ag[i][3]);
    s.addImage({ path: f, x: x + 0.2, y: y + 1.5, w: 2.35, h: 2.6, sizing: { type: 'cover', w: 2.35, h: 2.6 } });
  }
  s.addShape(pres.ShapeType.roundRect, { x: 0.7, y: 6.2, w: 11.75, h: 0.65, rectRadius: 0.3, fill: { color: K.esp }, line: { color: K.esp, width: 0 } });
  await circ(s, 'FaHandPointer', 0.9, 6.27, 0.5, K.ember, K.cream);
  T(s, 'You review. You tap. Then it acts. OTP and captcha stay with you.', { x: 1.6, y: 6.2, w: 10.6, h: 0.65, fontSize: 19, bold: true, color: K.cream, valign: 'middle' });
  s.addNotes("Four reviewable agents sit on top of the case. One: fill the cybercrime.gov.in complaint in a laptop browser; the person types the OTP and the captcha and presses submit. Two: email the bank dispute letter; the person reads the recipient and contents first. Three: call the bank's IVR and wait on hold, so the person does not have to. Four: check public records on the fraudster's UPI handle or link; the person reviews the exact identifiers before any lookup, and public search mentions stay unverified allegations. The rule: nothing acts without the person's tap. Be honest about test mode: email uses a local outbox, the phone agent uses an IVR simulator, and the practice portal stops at preview, with no complaint submitted.");

  // 5 LIVE DEMO
  s = pres.addSlide(); bg(s, K.esp);
  T(s, 'LIVE DEMO', { x: 0.8, y: 0.9, w: 7, h: 0.4, fontSize: 16, bold: true, charSpacing: 6, color: K.lemb });
  T(s, 'Live demo', { x: 0.8, y: 1.4, w: 7, h: 1.6, fontFace: H, fontSize: 88, bold: true, color: K.cream, valign: 'middle' });
  T(s, 'turant-app.vercel.app/report', { x: 0.8, y: 3.1, w: 7, h: 0.5, fontSize: 24, color: K.lemb, bold: true });
  const path5 = [['FaMicrophone', 'Speak the story'], ['FaBan', 'Block now'], ['FaFileAlt', 'Letter and complaint'], ['FaLaptop', 'Laptop agents']];
  for (let i = 0; i < 4; i++) {
    const x = 0.8 + i * 1.85;
    await circ(s, path5[i][0], x + 0.35, 4.3, 0.9, K.ember, K.cream);
    T(s, path5[i][1], { x: x - 0.1, y: 5.3, w: 1.7, h: 0.7, align: 'center', fontSize: 15, color: K.cream });
    if (i < 3) await arrow(s, x + 1.4, 4.55, 0.35, K.lemb);
  }
  T(s, 'A fictional SBI debit. Nothing is submitted.', { x: 0.8, y: 6.4, w: 7, h: 0.4, fontSize: 15, color: K.mute });
  phone(s, 'demo.png', 9.3, 0.9, 5.4, null, true);
  s.addNotes("Switch to the live phone now. Use the fictional SBI story: 'Twelve thousand rupees were debited from my SBI account. I clicked a link twenty minutes ago.' Show Block now, read the block script and the official bank source. Open the 1930 dialer and press Back without calling. In the guide show the incident description and the Read field. For the laptop switch, announce a separate fictional receipt. Show the payment route, the beneficiary bank named on the receipt and the resulting letter. Do not submit a complaint. If speech fails, type the same account. If the assistant drops, use the loaded guided tab. Identify any prepared case when switching. Return to slide 6.");

  // 6 TECH
  s = pres.addSlide(); bg(s, K.cream); kicker(s, 'TECHNICAL DEPTH');
  head(s, 'From speech to complaint in seconds');
  const box = (x, y, w, h, ic, t1, t2, fill, tc) => { s.addShape(pres.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.15, fill: { color: fill }, line: { color: fill, width: 0 } }); return null; };
  const nodes = [[0.7, 2.3, 'FaMobileAlt', 'Phone / web', 'App + Android wrapper', K.esp, K.cream], [4.0, 2.3, 'FaBrain', 'Brain', 'Extraction rules + case store', K.ember, K.cream], [7.3, 1.75, 'FaMicrophone', 'Speech to text', 'Whisper on our GPU server', K.apr, K.esp], [7.3, 3.45, 'FaCloud', 'Claude', 'Online chat, via router', K.apr, K.esp]];
  for (const n of nodes) {
    box(n[0], n[1], 2.9, 1.3, 0, 0, 0, n[5]);
    await circ(s, n[2], n[0] + 0.2, n[1] + 0.3, 0.7, n[5] === K.apr ? K.ember : K.cream, n[5] === K.apr ? K.cream : n[5]);
    T(s, n[3], { x: n[0] + 1.05, y: n[1] + 0.2, w: 1.8, h: 0.45, fontFace: H, fontSize: 18, bold: true, color: n[6], valign: 'middle' });
    T(s, n[4], { x: n[0] + 1.05, y: n[1] + 0.65, w: 1.8, h: 0.55, fontSize: 12, color: n[6] });
  }
  await arrow(s, 3.62, 2.8, 0.3, K.ember);
  s.addShape(pres.ShapeType.line, { x: 6.9, y: 2.4, w: 0.4, h: 0.6, flipV: true, line: { color: K.ember, width: 2.25, endArrowType: 'triangle' } });
  s.addShape(pres.ShapeType.line, { x: 6.9, y: 3.0, w: 0.4, h: 1.1, line: { color: K.ember, width: 2.25, endArrowType: 'triangle' } });
  // stats
  const stats = [['581 + 100+', 'app tests · brain tests'], ['72%', 'fully correct, blind test']];
  T(s, '585 app tests · 100+ brain tests', { x: 0.7, y: 4.95, w: 6.5, h: 0.6, fontFace: H, fontSize: 28, bold: true, color: K.ember, valign: 'middle' });
  T(s, '72% of blind speech runs fully correct (42 sentences, 7 languages)', { x: 0.7, y: 5.55, w: 8, h: 0.4, fontSize: 16 });
  // fallbacks
  s.addShape(pres.ShapeType.roundRect, { x: 10.55, y: 1.75, w: 2.1, h: 3.0, rectRadius: 0.15, fill: { color: K.esp }, line: { color: K.esp, width: 0 } });
  T(s, 'FALLBACKS', { x: 10.7, y: 1.9, w: 1.8, h: 0.3, fontSize: 12, bold: true, charSpacing: 2, color: K.lemb });
  T(s, [{ text: 'AI down:', options: { bold: true, breakLine: true } }, { text: 'guided flow', options: { breakLine: true } }, { text: ' ', options: { breakLine: true, fontSize: 6 } }, { text: 'Mic fails:', options: { bold: true, breakLine: true } }, { text: 'type or tap', options: { breakLine: true } }, { text: ' ', options: { breakLine: true, fontSize: 6 } }, { text: 'Case:', options: { bold: true, breakLine: true } }, { text: 'stays on phone' }], { x: 10.7, y: 2.3, w: 1.85, h: 2.3, fontSize: 15, color: K.cream });
  T(s, 'The case lives on the phone. Speech and conversation models are external.', { x: 0.7, y: 6.3, w: 9, h: 0.4, fontSize: 13, color: K.mute });
  foot(s, false, 6);
  s.addNotes("Walk the diagram left to right. The phone or web app, and the Android app which is a native wrapper of the same app, send speech to a speech-to-text step running on our own GPU server (an Intel Arc GPU), using Whisper. Our own brain extracts amount, bank, time and transaction reference with multilingual rules, saves each revision in a case store on the phone and blocks copying an outdated letter. Claude, reached through a router, handles the online conversation. The speech and conversation models and synthesis voices are external components. Online paths can send audio or words for processing. Tests: 585 app tests and 100+ brain tests. Accuracy: on our frozen third blind set of 42 new sentences in seven languages, with synthetic voices and 174 in-page runs, 72% of runs got every field right with nothing extra. Server Whisper large-v3 scored 65% on its separate 174 runs. Real callers in noisy rooms still need testing. Fallbacks: if the assistant drops, the guided flow continues after the app has loaded; if the mic fails, type or tap.");

  // 7 EDGE
  s = pres.addSlide(); bg(s, K.cream); kicker(s, 'EDGE AND ADOPTION');
  head(s, 'Why Turant, not just a call');
  const cols = ['1930 call only', 'Chatbot', 'Turant'];
  const rows = [['Picks out amount, bank, UTR', 0, 1, 2], ['Dated bank contact + block script', 0, 0, 2], ['Letters keep your corrections', 0, 1, 2], ['Agents that act on your tap', 0, 0, 2]];
  const gx = 0.7, gy = 1.75, c0 = 3.1, cw = 1.6, rh = 0.85;
  for (let c = 0; c < 3; c++) {
    const x = gx + c0 + c * cw;
    if (c === 2) s.addShape(pres.ShapeType.roundRect, { x: x - 0.05, y: gy - 0.05, w: cw + 0.1, h: 0.75 + rows.length * rh + 0.1, rectRadius: 0.12, fill: { color: K.esp }, line: { color: K.esp, width: 0 } });
    T(s, cols[c], { x, y: gy, w: cw, h: 0.7, align: 'center', valign: 'middle', fontFace: H, fontSize: 13, bold: true, color: c === 2 ? K.lemb : K.esp });
  }
  const ic = { 0: ['FaTimes', K.mute], 1: ['FaMinus', K.mute] };
  for (let r = 0; r < rows.length; r++) {
    const y = gy + 0.75 + r * rh;
    s.addShape(pres.ShapeType.line, { x: gx, y, w: c0 + 3 * cw, h: 0, line: { color: K.apr, width: 1 } });
    T(s, rows[r][0], { x: gx, y, w: c0 - 0.2, h: rh, fontSize: 16, valign: 'middle' });
    for (let c = 0; c < 3; c++) {
      const v = rows[r][c + 1]; const nm = v === 2 ? 'FaCheckCircle' : v === 1 ? 'FaMinusCircle' : 'FaTimesCircle'; const col = v === 2 ? K.lemb : K.mute;
      s.addImage({ data: await icon(nm, col), x: gx + c0 + c * cw + cw / 2 - 0.2, y: y + rh / 2 - 0.2, w: 0.4, h: 0.4 });
    }
  }
  T(s, 'Banks, 1930 and the portal stay the destinations. Turant carries your checked facts to each.', { x: 0.7, y: 6.0, w: 7.8, h: 0.7, fontSize: 15, color: K.mute });
  phone(s, 'A03-block-now.png', 9.0, 1.3, 4.2, null, false);
  phone(s, 'A05-complaint-preview.png', 10.95, 2.0, 4.2, null, false);
  T(s, 'Android app design (not shipped screenshots)', { x: 8.9, y: 6.45, w: 4.0, h: 0.35, align: 'center', fontSize: 13, bold: true, color: K.ember });
  foot(s, false, 7);
  s.addNotes("Banks, the national helpline and the government portal remain the reporting destinations. Calling 1930 alone means you have to state everything from memory, and a general chat assistant can only suggest steps. Turant listens in your language, picks out the amount, bank, time and transaction reference, shows the source and checked date of the bank contact, and turns a reviewed debit into the letter. A saved correction flows into every script and letter. Only the bank can confirm a block; the person places the call or files on the official channel. This comparison is our own assessment of what each route does, not a measured study. Adoption: we have no signed distribution partner and no measured adoption yet. Our proposed supervised trial is 30 to 50 participants recruited through a district cyber cell or a 1930 centre. The Android screens on the right are design renders of the Android app, not shipped screenshots; the Android app is a native wrapper of the same web app.");

  // 8 RISKS
  s = pres.addSlide(); bg(s, K.apr); kicker(s, 'RISKS AND FALLBACKS');
  head(s, 'When a step fails, you still finish');
  const rk = [['FaCloud', 'AI unavailable', 'Guided flow carries on'], ['FaMicrophone', 'Speech misheard', 'Type it, or tap to correct'], ['FaPhoneSlash', 'Dialer will not open', 'Read the script, dial by hand'], ['FaPaperPlane', 'Delivery fails', 'Copy or share the letter yourself']];
  for (let i = 0; i < 4; i++) {
    const x = 0.7 + (i % 2) * 6.0, y = 1.7 + Math.floor(i / 2) * 2.15;
    s.addShape(pres.ShapeType.roundRect, { x, y, w: 5.75, h: 1.9, rectRadius: 0.15, fill: { color: K.cream }, line: { color: K.cream, width: 0 } });
    await circ(s, rk[i][0], x + 0.3, y + 0.5, 0.9, K.esp, K.cream);
    T(s, rk[i][1], { x: x + 1.45, y: y + 0.3, w: 4.1, h: 0.5, fontFace: H, fontSize: 21, bold: true, color: K.ember, valign: 'middle' });
    await arrow(s, x + 1.45, y + 0.98, 0.3, K.esp);
    T(s, rk[i][2], { x: x + 1.9, y: y + 0.88, w: 3.7, h: 0.5, fontSize: 18, valign: 'middle' });
  }
  T(s, 'Demo safety: email uses an outbox, calls use a simulator, the practice portal stops at preview.', { x: 0.7, y: 6.15, w: 11.8, h: 0.4, fontSize: 14, color: K.esp2 });
  foot(s, false, 8);
  s.addNotes("The guided path can continue after the app has loaded even if the assistant drops. If speech recognition fails, in-page Whisper depends on a cached or downloadable model; typing and tapping are the immediate alternatives. If an amount or debit is ambiguous, ask the person to review it, and a wrong detail is corrected and the draft reopened. If the dialer fails, read the script and dial manually. If automated delivery is unavailable, the user can copy the letter or share the reviewed letter themselves. Email uses a local outbox, automated calls use an IVR simulator and the practice portal stops at preview. Keep OTP and PIN out of chat; the person handles any login challenge on the official channel. Still to measure: accuracy across phones and accents, cost per completed case, and time until the bank responds. In the trial we would log paid usage per completed report and cap paid calls while keeping the guided path available.");

  // 9 CLOSE
  s = pres.addSlide(); bg(s, K.esp);
  T(s, 'THE ASK', { x: 0.8, y: 0.9, w: 6, h: 0.4, fontSize: 16, bold: true, charSpacing: 6, color: K.lemb });
  T(s, 'Introduce us to a district cyber cell or a 1930 supervisor.', { x: 0.8, y: 1.5, w: 7.2, h: 2.4, fontFace: H, fontSize: 40, bold: true, color: K.cream });
  T(s, 'A host for a supervised trial. A mentor on bank disputes.', { x: 0.8, y: 4.0, w: 7, h: 0.5, fontSize: 20, color: K.apr });
  const wk = [['Weeks 1-4', 'Real phones, seniors'], ['Weeks 3-8', 'Supervised reports'], ['Weeks 6-12', 'Review results']];
  for (let i = 0; i < 3; i++) {
    const x = 0.8 + i * 2.4;
    s.addShape(pres.ShapeType.roundRect, { x, y: 4.95, w: 2.25, h: 1.1, rectRadius: 0.12, fill: { color: K.esp2 }, line: { color: K.mute, width: 1 } });
    T(s, wk[i][0], { x: x + 0.15, y: 5.05, w: 2.0, h: 0.4, fontFace: H, fontSize: 16, bold: true, color: K.lemb });
    T(s, wk[i][1], { x: x + 0.15, y: 5.5, w: 2.0, h: 0.45, fontSize: 14, color: K.cream });
  }
  T(s, 'turant-app.vercel.app', { x: 0.8, y: 6.5, w: 6, h: 0.4, fontSize: 20, bold: true, color: K.cream });
  phone(s, 'A01-home.png', 9.4, 0.9, 5.6, null, true);
  s.addNotes("Ask for an introduction to a district cyber cell or a 1930 supervisor who can host an opt-in, supervised trial, and to a bank dispute mentor. The proposed first 90 days: weeks 1 to 4, try the flow on real phones with seniors; weeks 3 to 8, run supervised reports if a local partner agrees; weeks 6 to 12, review completion, missing references and time to a checked report. Longer-term evaluation targets from the original plan, not observed results: report complete within one hour of the fraud, UTR captured in 70%+ of reports, 40%+ in a language other than English, 80%+ completion for users over 60. The phone on the right is the Android app design. Gmail and carrier approval and Play Store release are future dependencies. End on the introduction request and leave this slide on screen.");

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('ok');
})();
