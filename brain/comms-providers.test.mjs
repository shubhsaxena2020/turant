import test from 'node:test';
import assert from 'node:assert/strict';
import { googleMail, mailbox, outbox, simulatedMailbox, summarizeReply } from './comms/mail.mjs';
import { localIvr, menuDecision, navigateIvr } from './comms/ivr.mjs';
import { callDestination, phoneSettings, segmentAudio, wav } from './comms/phone.mjs';

test('outbox keeps an exact copy and a separate simulated reply per thread', async () => {
  const box = outbox(), letter = { to: simulatedMailbox, text: 'हिन्दी\nsecond line', subject: 'Dispute' };
  const a = await box.send(letter), b = await box.send(letter);
  box.simulate(a.threadId); box.simulate(a.threadId);
  assert.deepEqual(await box.replies(b), []);
  const replies = await box.replies(a);
  assert.equal(replies.length, 1);
  assert.equal(summarizeReply(replies[0].text).reference, 'SIM-0042');
  assert.throws(() => mailbox('a@example.invalid\r\nBcc:b@example.invalid'));
  assert.throws(() => mailbox('a@example.invalid,b@example.invalid'));
  assert.equal(summarizeReply('More documents required.\n> Complaint ID F-123').reference, undefined);
  assert.doesNotMatch(summarizeReply('Click https://evil.invalid or send a PIN').message, /evil|PIN/);
});

test('Gmail mock verifies account and scopes, sends one UTF-8 MIME letter and reads only the matching reply', async () => {
  const urls = [], address = 'owner@example.invalid', body = '₹450 · शिकायत\nsecond line';
  const env = { COMMS_GOOGLE_CLIENT_ID: 'fixture', COMMS_GOOGLE_CLIENT_SECRET: 'fixture', COMMS_GOOGLE_REDIRECT_URI: 'http://localhost:5413/api/agent' };
  const payload = (from, text) => ({ headers: [{ name: 'From', value: from }], mimeType: 'text/plain', body: { data: Buffer.from(text).toString('base64url') } });
  const gmail = googleMail(env, async (url, init) => {
    urls.push(url);
    if (url.endsWith('/token')) return Response.json({ access_token: 'mock', expires_in: 3600, scope: ['gmail.send','gmail.readonly'].map(s => 'https://www.googleapis.com/auth/' + s).join(' ') });
    if (url.endsWith('/profile')) return Response.json({ emailAddress: address });
    if (url.endsWith('/messages/send')) {
      const raw = Buffer.from(JSON.parse(init.body).raw, 'base64url').toString();
      assert.match(raw, /To: owner@example\.invalid\r\n/);
      assert.equal(Buffer.from(raw.split('\r\n\r\n')[1], 'base64').toString(), body);
      return Response.json({ id: 'out', threadId: 'thread' });
    }
    assert.ok(url.endsWith('/threads/thread?format=full'));
    return Response.json({ messages: [
      { id: 'older', labelIds: ['INBOX'], payload: payload(address,'old reply from a different case') },
      { id: 'out', labelIds: ['INBOX','SENT'], payload: payload(address,'self') },
      { id: 'other', labelIds: ['INBOX'], payload: payload('unrelated@example.invalid','wrong') },
      { id: 'in', labelIds: ['INBOX'], payload: payload('Owner <' + address + '>', 'Complaint ID X-0042') },
      { id: 'next', labelIds: ['SENT'], payload: payload(address, 'new unrelated outgoing letter') },
      { id: 'later', labelIds: ['INBOX'], payload: payload(address, 'reply to other letter') },
    ] });
  });
  assert.equal(googleMail({}), null);
  const flow = gmail.begin();
  assert.equal(new URL(flow.url).searchParams.get('code_challenge_method'), 'S256');
  const box = await gmail.finish('fixture', flow.verifier);
  const sent = await box.send({ to: address, subject: 'शिकायत', text: body });
  assert.deepEqual(await box.replies(sent, address), [{ id: 'in', text: 'Complaint ID X-0042' }]);
  assert.equal(urls.length, 4);
});

test('local IVR plays two menus, hold announcement, actual music and a human greeting before bridging the symbolic phone', async () => {
  const audio = [], events = [];
  await navigateIvr(localIvr({ wait: 1, onAudio: a => audio.push(a) }), { own: 'sim:person', to: 'sim:ivr' },
    (state, text) => events.push([state, text]), AbortSignal.timeout(3000));
  assert.deepEqual(events.map(e => e[0]), ['listening','menu','menu','holding','human','bridging','bridged','finished']);
  assert.match(events[1][1], /1/); assert.match(events[2][1], /3/);
  assert.equal(audio.length, 5);
  assert.equal(new Set(audio[3]).size > 8, true);
  assert.ok(audio.every(a => wav(a).readUInt32LE(24) === 8000));
  await assert.rejects(localIvr().dial({ own: 'sim:person', to: '1930' }));
});

test('menu decisions use only explicit navigation and stop at sensitive or ambiguous requests', () => {
  assert.deepEqual(menuDecision('Press four for an operator.'), { kind: 'press', digit: '4' });
  assert.deepEqual(menuDecision('To speak to a customer care executive, please press 7.'), { kind: 'press', digit: '7' });
  assert.deepEqual(menuDecision('Press zero to connect with an agent.'), { kind: 'press', digit: '0' });
  assert.deepEqual(menuDecision('Enter your PIN. For English press one.'), { kind: 'stop' });
  assert.deepEqual(menuDecision('Press one to confirm the block.'), { kind: 'stop' });
  assert.deepEqual(menuDecision('For account balances press two.'), { kind: 'stop' });
  assert.deepEqual(menuDecision('Please leave a message after the tone.'), { kind: 'stop' });
  assert.deepEqual(menuDecision(''), { kind: 'wait' });
  assert.equal(phoneSettings({}), null);
  assert.throws(() => callDestination(null, false, { own: '1930' }));
});

test('media segmentation discards silence and converts 8 kHz mu-law to little-endian PCM', () => {
  const out = [], push = segmentAudio(x => out.push(x));
  for (let i = 0; i < 50; i++) push(Buffer.alloc(160, 255));
  assert.equal(out.length, 0);
  for (let i = 0; i < 20; i++) push(Buffer.alloc(160, 0));
  for (let i = 0; i < 25; i++) push(Buffer.alloc(160, 255));
  assert.equal(out.length, 1);
  assert.equal(wav(out[0]).readInt16LE(44), -32124);
});

test('demo dialing resolves the enrolled runtime phone only; live targets come from the server directory', () => {
  const config = { base: 'https://voice.invalid', from: '+999000000001', pairs: [{ number: '+999000000002', key: 'fixture-pairing' }] };
  const fields = { own: config.pairs[0].number, pairing: config.pairs[0].key, bank: 'HDFC Bank', to: '1930' };
  assert.deepEqual(callDestination(config, true, fields), { to: fields.own, own: fields.own });
  assert.throws(() => callDestination(config, true, { ...fields, own: '1930' }));
  assert.throws(() => callDestination(config, true, { ...fields, pairing: 'wrong' }));
  assert.throws(() => callDestination(config, false, { ...fields, bank: 'Unknown bank' }));
  assert.throws(() => callDestination({ ...config, base: 'https://api.twilio.com' }, false, fields), /toll-free/);
  const allowed = callDestination(config, false, fields);
  assert.notEqual(allowed.to, fields.to);
  assert.match(allowed.source, /^https:/);
});

test('cancellation before dialing and during listening never starts a bridge', async () => {
  const controller = new AbortController(), actions = [];
  const transport = { async dial() {
    actions.push('dial');
    return { async listen() { controller.abort(); return 'Hello. How can I help?'; }, async bridge() { actions.push('bridge'); }, async end() { actions.push('end'); } };
  } };
  await assert.rejects(navigateIvr(transport, {}, () => {}, AbortSignal.abort()));
  assert.deepEqual(actions, []);
  await assert.rejects(navigateIvr(transport, {}, () => {}, controller.signal));
  assert.deepEqual(actions, ['dial','end']);
});
