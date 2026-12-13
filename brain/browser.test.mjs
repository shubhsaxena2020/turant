import test from 'node:test';
import assert from 'node:assert/strict';
import { browserAccess, browserOrigins } from './origins.mjs';
import { proposal, reviewActions } from './actions.mjs';
import { cleanRequest, converse, unverifiedContact } from './brain.mjs';
import { converseCall } from './call.mjs';

const origins = browserOrigins('https://preview.example, http://localhost:5401 https://*.example null');
function access(origin, method, headers = {}, expected = 'POST') {
  const response = new Map();
  const code = browserAccess({ method, headers: { origin, ...headers } }, { setHeader: (k, v) => response.set(k, v) }, origins, expected);
  return { code, response };
}

test('all default browser origins and explicit additions are admitted exactly', () => {
  for (const origin of ['https://turant-app.vercel.app', 'https://turant-voice.vercel.app', 'http://localhost:4400',
    'http://127.0.0.1:4400', 'http://localhost:5400', 'https://preview.example', 'http://localhost:5401']) {
    const { code, response } = access(origin, 'POST');
    assert.equal(code, 200);
    assert.equal(response.get('access-control-allow-origin'), origin);
    assert.ok(response.get('vary').includes('Origin'));
  }
  for (const origin of [undefined, 'null', 'https://turant-app.vercel.app.example', 'http://localhost:4401', 'https://unlisted.example', 'https://*.example']) {
    for (const method of ['GET', 'POST', 'OPTIONS']) {
      const { code, response } = access(origin, method);
      assert.equal(code, 403);
      assert.ok(!response.has('access-control-allow-origin'));
    }
  }
});

test('preflight admits local network access and just the headers and verb for the route', () => {
  const origin = 'https://turant-app.vercel.app';
  const headers = { 'access-control-request-method': 'POST', 'access-control-request-headers': 'X-Turant-Rid, Content-Type', 'access-control-request-private-network': 'true' };
  const { code, response } = access(origin, 'OPTIONS', headers);
  assert.equal(code, 204);
  assert.equal(response.get('access-control-allow-private-network'), 'true');
  assert.equal(response.get('access-control-allow-methods'), 'POST');
  assert.match(response.get('access-control-allow-headers'), /X-Turant-Rid/);
  assert.equal(access(origin, 'OPTIONS', { ...headers, 'access-control-request-headers': 'x-turant-key' }).code, 403);
  assert.equal(access(origin, 'OPTIONS', { ...headers, 'access-control-request-method': 'DELETE' }).code, 405);
  assert.equal(access(origin, 'OPTIONS', { 'access-control-request-method': 'GET' }, 'GET').code, 204);
  assert.equal(access(origin, 'GET', {}, 'GET').code, 200);
  assert.equal(access(origin, 'GET').code, 405);
});

test('proposals retain only supported kinds, destinations stay client-side, and evidence must come from the user', () => {
  const messages = [{ role: 'assistant', content: 'HDFC' }, { role: 'user', content: 'I lost 200 rupees from SBI.' }];
  assert.equal(proposal({ kind: 'send_money' }, messages), null);
  assert.deepEqual(proposal({ kind: 'bank_dispute', url: 'https://elsewhere.example' }, messages), { kind: 'bank_dispute' });
  assert.deepEqual(proposal({ kind: 'fill_report', quotes: ['HDFC', '200 rupees'] }, messages), { kind: 'fill_report', quotes: ['200 rupees'] });
  const own = [{ role: 'user', content: 'My account is at Example Cooperative Bank.' }];
  const bank = proposal({ kind: 'fill_report', bank: 'Example Cooperative Bank' }, own);
  assert.equal(bank.bank, 'Example Cooperative Bank');
  assert.equal(proposal({ kind: 'fill_report', bank: 'Another Bank' }, own).bank, undefined);
  const separate = proposal({ kind: 'fill_report', quotes: ['My account'] }, own);
  assert.deepEqual(reviewActions([bank, separate], own, [], false).proposals, [
    { ...bank, quotes: [own[0].content, 'My account'] },
  ]);
  assert.deepEqual(proposal({ kind: 'block_steps', bank: 'HDFC' }, messages), { kind: 'block_steps' });
  assert.deepEqual(proposal({ kind: 'block_steps', bank: 'SBI' }, messages), { kind: 'block_steps', bank: 'SBI' });
  assert.deepEqual(reviewActions([], messages, ['model note'], true).proposals, [
    { kind: 'fill_report', quotes: [messages[1].content] }, { kind: 'portal_complaint' },
  ]);
});

test('both transports return the same action proposal only after the response guard', async () => {
  const input = cleanRequest({ messages: [{ role: 'user', content: 'Remind me to check the complaint.' }] });
  const tool_calls = [{ id: 't', type: 'function', function: { name: 'propose_action', arguments: '{"kind":"reminder"}' } }];
  for (const content of ['Review the reminder on your screen.', 'Please share your OTP.']) {
    const chat = await converse(input, async () => ({ content, tool_calls }));
    const events = [];
    await converseCall(input, async (_msgs, _tools, emit) => { emit(content); return { content, tool_calls }; }, e => events.push(e));
    for (const res of [chat, events.at(-1)]) assert.deepEqual(res.proposals, content.startsWith('Review') ? [{ kind: 'reminder' }] : undefined);
  }
});

test('a currency amount in a report read-back is distinct from an unverified contact', () => {
  assert.equal(unverifiedContact('I noted 2,700 rupees after a fake KYC call.'), false);
  assert.equal(unverifiedContact('Call 1930 to report ₹2,700.'), false);
  assert.equal(unverifiedContact('For the ₹2,700 dispute, call 1800 555 7777.'), true);
});

test('mission transport carries bounded review intents without source text, destinations or identifiers', async () => {
  const input = cleanRequest({ messages: [{ role:'user', content:'prepare my paperwork' }],
    report:{ utr:'private-value' }, mission:{ rev:2,rowCount:3,extra:'private-value',
      steps:[{channel:'bank',state:'reported',reference:'private-value'},{channel:'elsewhere',state:'todo'}] } });
  assert.deepEqual(input.mission, {rev:2,rowCount:3,steps:[{channel:'bank',state:'reported'}]});
  assert.deepEqual(input.report, {});
  const args = {kind:'mission',intent:'prepare_packet',url:'private-value',reference:'private-value'};
  assert.equal(proposal(args, input.messages), null);
  assert.equal(proposal({...args,intent:'dial'},input.messages,input.mission), null);
  const result = {content:'Review the packet.',tool_calls:[{id:'m1',type:'function',function:{name:'propose_action',arguments:JSON.stringify(args)}}]};
  const chat = await converse(input, async () => result);
  const events = [];
  await converseCall(input, async () => result, e => events.push(e));
  for (const res of [chat,events.at(-1)]) assert.deepEqual(res.proposals,[{kind:'mission',intent:'prepare_packet'}]);
});
