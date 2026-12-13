import test from 'node:test';
import assert from 'node:assert/strict';
import { readTrailRequest, reportMentions, investigate } from './trail.mjs';
import { trailSummary } from './trailRouting.mjs';
import { cleanRequest, converse } from './brain.mjs';
import { converseCall } from './call.mjs';

test('only confirmed bounded identifiers may trigger a public lookup', () => {
  const form = { action: 'trail', confirmPublicLookup: true, upi: 'sample@YBL' };
  assert.deepEqual(readTrailRequest(form), { upi: 'sample@ybl' });
  for (const edit of [{ confirmPublicLookup: false }, { city: 'Delhi' }, { action: 'send' }, { domain: 'https://test.com/q?secret' },
    { phone: 'phone=9876500000' }, { upi: 'bad@ok@ybl' }, { domain: '127.0.0.1' }])
    assert.equal(readTrailRequest({ ...form, ...edit }), null);
  assert.match(trailSummary('oksbi'), /Google Pay and PSP State Bank of India/);
  assert.match(trailSummary('paytm'), /Paytm and PSP Yes Bank/);
  assert.match(trailSummary('__proto__'), /unverified/);
});

test('aggregate exact matches without leaking untrusted text, identifiers, destinations or duplicate pages', () => {
  const row = { title: 'A KYC scam from sample@ybl', snippet: 'Call 9999999999 at https://bad.example/', url: 'https://www.reddit.com/r/a/comments/b' };
  const result = reportMentions('upi', 'sample@ybl', [row, { ...row, url: row.url + '?tracking=1' },
    { ...row, title: 'A KYC scam from xsample@ybl' }, { ...row, title: 'sample@ybl is not a scam' },
    { ...row, url: 'https://www.reddit.com.example/path' }]);
  assert.equal(result.sources.length, 1);
  assert.equal(result.sources[0].kyc, true);
  assert.equal(result.sources[0].publisher, 'Reddit');
  assert.doesNotMatch(JSON.stringify(result), /999|https|sample@|call /i);
  assert.equal(reportMentions('phone', '9876500000', [{ ...row, title: '+91 98765 00000 phishing' }]).sources.length, 1);
});

test('registry evidence is exact, dated, and queried only at a fixed registry', async () => {
  const events = [], requested = [];
  await investigate({ domain: 'login.sample.co.in' }, e => events.push(e), {
    now: new Date('2026-12-13T00:00:00Z'), search: async () => [],
    request: async (url, opts) => { requested.push(url); assert.equal(opts.redirect, 'error'); return Response.json({
      objectClassName: 'domain', ldhName: 'SAMPLE.CO.IN',
      events: [{ eventAction: 'last changed', eventDate: '2026-12-12' }, { eventAction: 'registration', eventDate: '2026-12-05' }],
    }); },
  });
  assert.deepEqual(requested, ['https://rdap.nixiregistry.in/rdap/domain/sample.co.in']);
  assert.deepEqual(events.map(e => e.step), ['registration', 'mentions', 'done']);
  assert.equal(events.at(-1).result.rdap.age, 8);
  assert.equal(events.at(-1).result.mentions[0].status, 'unavailable');
  for (const object of [{}, { objectClassName: 'domain', ldhName: 'different.com' }]) {
    await investigate({ domain: 'sample.com' }, e => events.push(e), { search: async () => [], request: async () => Response.json(object) });
    assert.equal(events.at(-1).result.rdap.status, 'unknown');
  }
});

test('chat and call read the allowlisted saved routing handle, ignoring model-supplied identifiers', async () => {
  const input = cleanRequest({ messages: [{ role: 'user', content: 'Trace the payment' }], mission: { rev: 1, rowCount: 1, trailHandle: 'ybl' } });
  for (const route of ['chat', 'call']) {
    let rounds = 0;
    const model = async (messages, tools, emit) => {
      if (!rounds++) {
        assert.ok(tools.some(t => t.function.name === 'money_trail'));
        return { tool_calls: [{ id: 'read', type: 'function', function: { name: 'money_trail', arguments: '{"handle":"oksbi"}' } }] };
      }
      assert.match(messages.at(-1).content, /PhonePe and PSP Yes Bank/);
      const content = 'PhonePe used Yes Bank for routing. The receiving bank needs payment evidence.';
      emit?.(content);
      return { content };
    };
    const events = [];
    if (route === 'chat') events.push(await converse(input, model));
    else await converseCall(input, model, e => events.push(e));
    assert.deepEqual(events.at(-1).proposals, [{ kind: 'mission', intent: 'money_trail' }]);
    assert.equal(rounds, 2);
  }
});
