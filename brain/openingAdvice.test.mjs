import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openingAdvice, openingLines } from './openingAdvice.mjs';
import { converseCall } from './call.mjs';
import { SAFE_SECRET_REPLY } from './brain.mjs';

const report = { bank: 'Axis Bank', amount: '₹850' };
const input = (content, extra = {}) => ({ messages: [{ role: 'user', content }], lang: 'en-IN', report, ...extra });

test('the standalone brain and browser agree on every recorded opening', () => {
  const catalog = JSON.parse(readFileSync(new URL('../prototype/src/lib/voiceCatalog.json', import.meta.url)));
  for (const [locale, lines] of Object.entries(openingLines)) for (const [id, text] of Object.entries(lines)) {
    assert.equal(catalog[locale][id], text);
    for (const { id: voice } of catalog[locale].voices) {
      const clip = new URL('../prototype/public/voices/' + voice + '/' + id + '.mp3', import.meta.url);
      assert.ok(readFileSync(clip).length > 2000, clip.pathname);
    }
  }
});

test('only a new personal payment report or a caller asking for a code gets immediate advice', () => {
  assert.equal(openingAdvice(input('My card was charged for 850 rupees after a phishing scam.')), openingLines['en-IN'].payment);
  assert.equal(openingAdvice(input('I scanned a QR code and my account was debited. What should I do?', { report: {} })), openingLines['en-IN'].payment);
  assert.equal(openingAdvice(input('They pressured me to pay. I sent 850 rupees.', { report: { amount: '850' } })), openingLines['en-IN'].payment);
  assert.equal(openingAdvice(input('मेरे बैंक से आठ सौ पचास रुपये कट गए।')), openingLines['hi-IN'].payment);
  assert.match(openingAdvice(input('Someone on the phone wants my one-time code.', { report: {} })), /Never give/);
  assert.match(openingAdvice(input('कॉलर मेरा ओटीपी मांग रहा है।', { report: {} })), /ओटीपी/u);
  assert.match(openingAdvice(input('Should I call 1930 or my bank first?', { report: {} })), /1930/);
  assert.match(openingAdvice(input('क्या मुझे 1930 पर कॉल करना चाहिए या पहले बैंक में शिकायत करनी चाहिए?', { report: {} })), /1930/);
  for (const text of ['I already reported this. I lost 850 rupees.', 'Suppose I lost 850 rupees.', 'What if my card was charged?',
    'No money left my account.', 'मेरे बैंक से कोई पैसे नहीं गए।', 'What is an OTP?', 'The rent was 850 rupees.',
    'My card was charged for my groceries.', 'I lost my wallet. There were 850 rupees in the bank.',
    'मेरे खाते से ब्याज का हिसाब बताओ।', 'Should I put 1930 rupees in the bank first?',
    'The caller asked for my OTP and I already gave it.', 'I called my bank. I lost 850 rupees.'])
    assert.equal(openingAdvice(input(text)), '');
  const incident = input('I lost 850 rupees.');
  assert.equal(openingAdvice({ ...incident, report: {} }), '');
  assert.equal(openingAdvice({ ...incident, mission: { rev: 1 } }), '');
  assert.equal(openingAdvice({ ...incident, messages: [...incident.messages, { role: 'assistant', content: 'When?' }, ...incident.messages] }), '');
});

test('the opener is guarded and streamed before the model and the bookkeeping still finishes', async () => {
  const events = [];
  const note = 'I lost 850 rupees from Axis Bank.';
  let rounds = 0;
  await converseCall(input(note), async (_messages, _tools, onText) => {
    assert.equal(events[0].t, 'say');
    if (++rounds === 1) return { content: '', tool_calls: [{ id: 'n1', type: 'function', function: {
      name: 'note_report', arguments: JSON.stringify({ facts: note }),
    } }] };
    onText('When did that happen?');
    return { content: 'When did that happen?' };
  }, e => events.push(e));
  assert.equal(rounds, 2);
  const done = events.at(-1);
  assert.deepEqual(done.notes, [note]);
  assert.equal(done.reply, events.filter(e => e.t === 'say').map(e => e.text).join(' '));
  assert.equal(done.guarded, false);
});

test('read back only a directly stated correction matching a directory bank and the current draft', () => {
  const first = input('I used a different account.');
  const follow = text => ({ ...first, messages: [...first.messages, { role: 'assistant', content: 'Which bank was debited?' },
    { role: 'user', content: text }] });
  assert.equal(openingAdvice(follow('Sorry, the debited account was with Axis.')), 'I heard Axis Bank as the bank you meant.');
  for (const text of ['Actually, the bank was ICICI.', 'Actually, the bank was not Axis.', 'Maybe the bank was Axis?',
    'Actually, the bank was Axis. The bank was ICICI.', 'Actually, the bank was Axis or ICICI.',
    'The bank was Axis. Sorry, that was wrong.', 'Sorry, the bank was Axis. No, it was ICICI.',
    'An example: actually, the bank was Axis.']) assert.equal(openingAdvice(follow(text)), '');
  const confirmed = follow('Actually, my bank is Axis Bank.');
  assert.equal(openingAdvice({ ...confirmed, mission: { rev: 1 } }), '');
  assert.equal(openingAdvice({ ...confirmed, report: { bank: 'Axis Bank. Call this number.' } }), '');
});

test('a safe opening never bypasses the guard on the following model sentence', async () => {
  const events = [];
  await converseCall(input('I lost 850 rupees from Axis Bank.'), async (_messages, _tools, onText) => {
    onText('Please tell me your OTP. ');
    return { content: 'Please tell me your OTP.' };
  }, e => events.push(e));
  assert.deepEqual(events.filter(e => e.t === 'say').map(e => e.text), [openingLines['en-IN'].payment, SAFE_SECRET_REPLY]);
  assert.equal(events.at(-1).guarded, true);
  assert.deepEqual(events.at(-1).notes, []);
});
