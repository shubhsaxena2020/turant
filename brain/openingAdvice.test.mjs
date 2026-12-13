import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openingAdvice } from './openingAdvice.mjs';
import { converseCall } from './call.mjs';

const report = { bank: 'Axis Bank', amount: '₹850' };
const input = (content, extra = {}) => ({ messages: [{ role: 'user', content }], lang: 'en-IN', report, ...extra });

test('only a new personal payment report or a caller asking for a code gets immediate advice', () => {
  assert.match(openingAdvice(input('My card was charged for 850 rupees.')), /official app/);
  assert.match(openingAdvice(input('मेरे बैंक से आठ सौ पचास रुपये कट गए।')), /आधिकारिक ऐप/u);
  assert.match(openingAdvice(input('Someone on the phone wants my one-time code.', { report: {} })), /Never give/);
  for (const text of ['I already reported this. I lost 850 rupees.', 'Suppose I lost 850 rupees.', 'What if my card was charged?',
    'No money left my account.', 'मेरे बैंक से कोई पैसे नहीं गए।', 'What is an OTP?', 'The rent was 850 rupees.'])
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
