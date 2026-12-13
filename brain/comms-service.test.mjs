import test from 'node:test';
import assert from 'node:assert/strict';
import { communications } from './comms/service.mjs';
import { simulatedMailbox } from './comms/mail.mjs';
import { localIvr } from './comms/ivr.mjs';
import { setTimeout as delay } from 'node:timers/promises';
import { cleanRequest, converse } from './brain.mjs';
import { converseCall } from './call.mjs';

const owner = 'a'.repeat(36), other = 'b'.repeat(36), caseId = 'case-001';
const email = { action: 'prepare', kind: 'email', provider: 'outbox', caseId, rev: 1, bank: 'Fixture bank',
  to: simulatedMailbox, subject: 'My dispute', text: 'Exact ₹100\nline two' };
const confirm = p => ({ ...p, action: 'confirm', caseId, rev: 1 });

test('chat and streamed voice read the same bounded communication status and offer a local review', async () => {
  const input = cleanRequest({ messages: [{ role: 'user', content: 'Are you on hold?' }],
    mission: { rev: 1, rowCount: 1, communication: { provider: 'ivr', state: 'holding', privateText: 'secret fixture text' } } });
  assert.ok(!JSON.stringify(input).includes('secret fixture text'));
  const model = async (messages, tools, onText) => {
    const last = messages.at(-1);
    if (last.role === 'tool') { onText?.(last.content); return { content: last.content }; }
    return { content: '', tool_calls: [{ id: 'status', type: 'function',
      function: { name: 'communications_status', arguments: '{}' } }] };
  };
  const chat = await converse(input, model), events = [];
  await converseCall(input, model, e => events.push(e));
  for (const r of [chat, events.at(-1)]) {
    assert.match(r.reply, /simulation.*on hold/i);
    assert.deepEqual(r.proposals, [{ kind: 'mission', intent: 'communications' }]);
  }
});

test('background thread watcher sees a new reply without a browser poll', async t => {
  let inbound = [], observed;
  const box = { address: 'owner@example.invalid', send: async () => ({ id: 'out', threadId: 't' }), replies: async () => {
    if (inbound.length) observed();
    return inbound;
  } };
  const google = { begin: () => ({ state: 'state', verifier: 'fixture', url: 'unused' }), finish: async () => box };
  const s = communications({ COMMS_DEMO_MODE: 'off' }, { google, watchMs: 10 }); t.after(() => s.close());
  const act = b => s.dispatch(owner, b);
  await act({ caseId, action: 'oauth_start' });
  await act({ action: 'oauth_finish', state: 'state', code: 'fixture' });
  const p = await act({ ...email, provider: 'gmail', to: 'desk@example.invalid' });
  await act(confirm(p));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Watcher did not run')), 2000);
    observed = () => { clearTimeout(timer); setImmediate(resolve); };
    inbound = [{ id: 'reply', text: 'Complaint ID EX-0042' }];
  });
  const result = await act({ caseId, action: 'status' });
  assert.equal(result.events.at(-1).reference, 'EX-0042');
  assert.equal(result.events.at(-1).selfOnly, false);
});

test('server enforces demo identity, exact letter, one send and session/case isolation', async t => {
  const s = communications({}); t.after(() => s.close());
  const act = b => s.dispatch(owner, b);
  const config = await act({ caseId, action: 'status' });
  assert.deepEqual([config.demo,config.google,config.phone], [true,false,false]);
  await assert.rejects(act({ ...email, to: 'recipient@example.invalid', demo: false, verifiedAddress: 'recipient@example.invalid' }), /verified/);
  const p = await act(email);
  assert.equal(p.id, (await act(email)).id);
  assert.deepEqual((await act({ caseId, action: 'status' })).events, []);
  await assert.rejects(act({ ...confirm(p), review: { ...p.review, text: 'changed' } }), /changed/);
  await assert.rejects(act({ ...confirm(p), rev: 2 }), /changed/);
  await assert.rejects(act({ ...confirm(p), caseId: 'case-002' }));
  await s.dispatch(other, { caseId, action: 'status' });
  await assert.rejects(s.dispatch(other, confirm(p)));
  await Promise.all([act(confirm(p)), act(confirm(p))]);
  assert.deepEqual((await act({ caseId, action: 'status' })).events.map(e => e.state), ['sending','watching']);
  await assert.rejects(act(email), /already/);
  const reply = await act({ action: 'simulate_reply', caseId, id: p.id });
  assert.equal(reply.events.at(-1).reference, 'SIM-0042');
  assert.deepEqual((await s.dispatch(other, { caseId, action: 'status' })).events, []);
  assert.deepEqual((await act({ caseId: 'case-002', action: 'status' })).events, []);
});

test('OAuth binds a one-use state and identity to the originating browser and expires drafts', async t => {
  let at = 0, sends = 0;
  const box = { address: 'owner@example.invalid', async send() { sends++; throw Error(); }, async replies() { return []; } };
  const google = { begin: () => ({ state: 'opaque', verifier: 'private', url: 'https://accounts.google.com/' }),
    finish: async (code, verifier) => { assert.equal(code, 'fixture'); assert.equal(verifier, 'private'); return box; } };
  const s = communications({}, { google, now: () => at }); t.after(() => s.close());
  const act = b => s.dispatch(owner, b), finish = { action: 'oauth_finish', state: 'opaque', code: 'fixture' };
  await act({ caseId, action: 'oauth_start' }); await assert.rejects(s.dispatch(other, finish));
  await assert.rejects(act({ ...finish, state: 'wrong' }));
  assert.equal((await act(finish)).caseId, caseId); await assert.rejects(act(finish));
  const draft = { ...email, provider: 'gmail', to: box.address };
  await assert.rejects(act({ ...draft, to: 'someone@example.invalid' }), /verified/);
  const stale = await act(draft); at += 300001;
  await assert.rejects(act(confirm(stale)), /expired/);
  const p = await act(draft);
  assert.equal((await act(confirm(p))).events.at(-1).state, 'unknown');
  await act(confirm(p)); assert.equal(sends, 1);
});

test('phone job produces auditable progress independently of the browser and never dials a supplied destination in simulation', async t => {
  const s = communications({}, { sim: localIvr({ wait: 1 }) }); t.after(() => s.close());
  const act = b => s.dispatch(owner, b);
  const p = await act({ ...email, kind: 'phone', provider: 'ivr', to: '1930' });
  assert.deepEqual(p.review, { kind: 'phone', provider: 'ivr', own: 'sim:person', to: 'sim:ivr' });
  await act(confirm(p));
  for (let i = 0; i < 50; i++) {
    if ((await act({ action: 'status', caseId })).events.at(-1)?.state === 'finished') break;
    await delay(10);
  }
  const states = (await act({ action: 'status', caseId })).events.map(e => e.state);
  assert.deepEqual(states, ['dialing','listening','menu','menu','holding','human','bridging','bridged','finished']);
});
