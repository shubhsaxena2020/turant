// Turant finale deck v4: photo-first.
const path = require('path'); const fs = require('fs');
const pptxgen = require('pptxgenjs');
const { applyTheme } = require('C:/Users/shubh/.claude/skills/pptx/scripts/apply_theme.js');
const IMG = (f) => path.join(__dirname, 'img', f);
const OUT = 'C:/Users/shubh/Desktop/Turant-finale/Turant-finale-v4.pptx';
const K = { esp: '37251D', cream: 'FBF6EF', ember: 'B83D14', lemb: 'FFAC79', apr: 'F7E5D5', mute: '8A6F60', esp2: '4A3329' };
const THEME = { name: 'Turant Warm', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: K.esp, lt1: K.cream, dk2: K.esp2, lt2: K.apr, accent1: K.ember, accent2: K.lemb, accent3: K.mute, accent4: K.apr, accent5: K.esp2, accent6: K.cream, hlink: K.ember, folHlink: K.mute } };
const H = 'Cambria', B = 'Calibri';
// speaker notes carried over from v3
const v3 = fs.readFileSync(path.join(__dirname, '..', 'v3', 'build.js'), 'utf8');
const NOTES = [...v3.matchAll(/s\.addNotes\(("(?:[^"\\]|\\.)*")\)/g)].map(m => JSON.parse(m[1]));
if (NOTES.length !== 9) throw new Error('notes ' + NOTES.length);
NOTES[2] = NOTES[2].replace('These are screenshots of the live app.', 'The phone on the slide is a screenshot of the live app.');
NOTES[6] = NOTES[6].replace(' The Android screens on the right are design renders of the Android app, not shipped screenshots; the Android app is a native wrapper of the same web app.', ' The Android app is a native wrapper of the same web app.');
NOTES[8] = NOTES[8].replace(' The phone on the right is the Android app design.', '');
const AI = ' Picture note: the photographs in this deck are AI-generated illustrations made for this talk (model cx/gpt-image-2.5) plus our own still-life photos; they are not real users or testimonials.';
NOTES[0] += AI;
NOTES[8] += AI;

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.author = 'Shubh Saxena';
pres.title = 'Turant: India Runs on Voice finale';
pres.theme = { headFontFace: H, bodyFontFace: B };

function T(s, text, o) { s.addText(text, Object.assign({ isTextBox: true, margin: 0, fontFace: B, color: K.cream, valign: 'top' }, o)); }
function slide(photo, overlays, n) {
  const s = pres.addSlide(); s.background = { color: K.esp };
  s.addImage({ path: IMG(photo), x: 0, y: 0, w: 13.333, h: 7.5 });
  for (const o of overlays) s.addImage({ path: IMG(o), x: 0, y: 0, w: 13.333, h: 7.5 });
  s.addNotes(NOTES[n]);
  return s;
}
const kick = (s, t, y = 1.2) => T(s, t, { x: 0.8, y, w: 6, h: 0.35, fontSize: 15, bold: true, charSpacing: 6, color: K.lemb });
const headline = (s, t, o = {}) => T(s, t, Object.assign({ x: 0.8, y: 1.7, w: 6.2, h: 2.6, fontFace: H, fontSize: 48, bold: true, valign: 'top' }, o));
const sub = (s, t, o = {}) => T(s, t, Object.assign({ x: 0.8, y: 4.5, w: 5.8, h: 1.0, fontSize: 22, color: K.apr }, o));
function shot(s, f, x, y, h) {
  const { execFileSync } = require('child_process');
  const ar = parseFloat(execFileSync('python', ['-c', `from PIL import Image;im=Image.open(r'${IMG(f)}');print(im.size[0]/im.size[1])`]).toString());
  s.addShape(pres.ShapeType.roundRect, { x: x - 0.06, y: y - 0.06, w: h * ar + 0.12, h: h + 0.12, rectRadius: 0.12, fill: { color: K.cream }, line: { color: K.cream, width: 0 }, shadow: { type: 'outer', color: '000000', opacity: 0.35, blur: 12, offset: 4, angle: 90 } });
  s.addImage({ path: IMG(f), x, y, w: h * ar, h });
}

(async () => {
  // 1 TITLE
  let s = slide('c_g1.jpg', ['ov_left.png'], 0);
  kick(s, 'TURANT', 1.0);
  headline(s, 'Lost money to a scam?', { y: 1.6, h: 1.8, fontSize: 48, w: 7.6 });
  T(s, 'Just say what happened.', { x: 0.8, y: 3.7, w: 6.2, h: 0.9, fontFace: H, fontSize: 36, bold: true, italic: true, color: K.lemb });
  T(s, 'turant-app.vercel.app', { x: 0.8, y: 5.4, w: 6, h: 0.4, fontSize: 22, bold: true, color: K.cream });
  T(s, 'Shubh Saxena  ·  India Runs on Voice finale', { x: 0.8, y: 6.7, w: 6.5, h: 0.3, fontSize: 13, color: K.apr });

  // 2 PROBLEM
  s = slide('c_g2.jpg', ['ov_left.png', 'ov_flat.png'], 1);
  kick(s, 'THE PROBLEM');
  headline(s, 'Fraud is huge. Reporting is hard.', { y: 1.6, h: 2.2, fontSize: 42 });
  T(s, '₹22,495 crore', { x: 0.8, y: 4.0, w: 6.4, h: 1.2, fontFace: H, fontSize: 64, bold: true, color: K.lemb, valign: 'middle' });
  T(s, 'reported lost to financial fraud in India, 2025', { x: 0.8, y: 5.25, w: 6.2, h: 0.5, fontSize: 20, color: K.cream });
  T(s, 'Source: MHA Rajya Sabha replies, 2026  ·  LocalCircles survey, Jun 2025', { x: 0.8, y: 6.85, w: 8, h: 0.3, fontSize: 11, color: K.apr });

  // 3 WHAT TURANT DOES
  s = slide('c_g3.jpg', ['ov_bottom.png'], 2);
  kick(s, 'WHAT TURANT DOES', 4.95);
  headline(s, 'Say it. Block it. Report it.', { y: 5.35, h: 1.0, fontSize: 46, w: 9 });
  sub(s, 'In your own language, with a tap to confirm.', { y: 6.5, h: 0.45, w: 8, fontSize: 20 });
  shot(s, 'block.png', 10.4, 0.8, 5.0);

  // 4 AGENTS
  s = slide('c_g4.jpg', ['ov_bottom.png'], 3);
  kick(s, 'FOUR AGENTS', 4.95);
  headline(s, 'Agents do the legwork. You tap.', { y: 5.35, h: 1.0, fontSize: 46, w: 11 });
  sub(s, 'Nothing acts without your tap.', { y: 6.5, h: 0.45, w: 8, fontSize: 22, bold: true, color: K.lemb });

  // 5 LIVE DEMO
  s = slide('c_g6.jpg', ['ov_left.png', 'ov_flat.png'], 4);
  kick(s, 'LIVE DEMO', 1.5);
  T(s, 'Live demo', { x: 0.8, y: 2.0, w: 7.5, h: 1.8, fontFace: H, fontSize: 88, bold: true, valign: 'middle' });
  T(s, 'turant-app.vercel.app/report', { x: 0.8, y: 4.0, w: 7.5, h: 0.6, fontSize: 28, bold: true, color: K.lemb });
  T(s, 'A fictional SBI debit. Nothing is submitted.', { x: 0.8, y: 6.5, w: 7, h: 0.4, fontSize: 15, color: K.apr });
  shot(s, 'demo.png', 9.6, 0.7, 6.0);

  // 6 TECH
  s = slide('c_s_env.jpg', ['ov_left.png'], 5);
  kick(s, 'TECHNICAL DEPTH');
  headline(s, 'From speech to complaint in seconds', { y: 1.7, h: 2.6, fontSize: 42 });
  T(s, '72%', { x: 0.8, y: 4.3, w: 4, h: 1.2, fontFace: H, fontSize: 72, bold: true, color: K.lemb, valign: 'middle' });
  T(s, 'of blind speech runs fully correct  ·  585 app tests  ·  100+ brain tests', { x: 0.8, y: 5.55, w: 5.6, h: 0.8, fontSize: 18, color: K.cream });

  // 7 EDGE
  s = slide('c_g5.jpg', ['ov_left.png'], 6);
  kick(s, 'EDGE AND ADOPTION');
  headline(s, 'Not just a call.\nNot just a chatbot.', { y: 1.7, h: 2.4, fontSize: 46 });
  sub(s, 'Turant carries your checked facts to the bank, 1930 and the portal.', { y: 4.4, h: 1.2, w: 5.6, fontSize: 22 });

  // 8 RISKS
  s = slide('c_g7.jpg', ['ov_bottom.png'], 7);
  kick(s, 'RISKS AND FALLBACKS', 4.95);
  headline(s, 'When a step fails, you still finish', { y: 5.35, h: 1.0, fontSize: 40, w: 11 });
  sub(s, 'Type it, tap it, or dial it yourself.', { y: 6.5, h: 0.45, w: 9, fontSize: 20 });

  // 9 CLOSE
  s = slide('c_g8.jpg', ['ov_left.png', 'ov_flat.png'], 8);
  kick(s, 'THE ASK', 1.0);
  headline(s, 'Introduce us to a district cyber cell or a 1930 supervisor.', { y: 1.5, h: 3.4, fontSize: 38, w: 6.4 });
  sub(s, 'A host for a supervised trial.', { y: 5.1, h: 0.5, fontSize: 22 });
  T(s, 'turant-app.vercel.app', { x: 0.8, y: 6.3, w: 6, h: 0.45, fontSize: 24, bold: true, color: K.cream });

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('ok');
})();
