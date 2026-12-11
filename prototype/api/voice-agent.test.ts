import { expect, it } from 'vitest';
import { guardReply, CONTACT_REPLY } from '../../brain/brain.mjs';
import { converseCall } from '../../brain/call.mjs';
it('keeps unsourced contacts out of chat, streamed speech and final output', async () => {
  const bad = 'Dial 1800 000 1234 for help.';
  expect(guardReply(bad)).toBe(CONTACT_REPLY);
  expect(guardReply('Call 1930.')).toBe('Call 1930.');
  expect(guardReply('You lost 5000 rupees.')).toBe('You lost 5000 rupees.');
  const events = [];
  await converseCall({ messages: [{ role: 'user', content: 'Whom can I call?' }], lang: 'en-IN', report: {} },
    async (_messages, _tools, delta) => { delta(bad); return { content: bad }; }, e => events.push(e));
  expect(events.find(e => e.t === 'say').text).toBe(CONTACT_REPLY);
  expect(JSON.stringify(events)).not.toContain('1234');
});
