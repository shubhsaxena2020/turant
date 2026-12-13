import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { openPortal, fillComplaint, extractAcknowledgement, readReceiptLabel, acceptTerms, photograph, captchaImage } from './portalBrowser.mjs';
import { portalAgent } from './portalAgent.mjs';
import { cleanRequest, converse } from './brain.mjs';
import { converseCall } from './call.mjs';

const token = () => randomBytes(32).toString('hex');
const draft = { story: 'This is a local rehearsal using two fictional payments. I selected both debits in my sample case. I have checked their dates, amounts and transaction references against the sample alerts. Please include both rows separately in the preview.',
  time: '2026-12-13 09:20', suspectPhone: '',
  rows: [{ bank: 'Sample bank', date: '2026-12-13', amount: '500.25', reference: '000000000041' },
    { bank: 'Second sample bank', date: '2026-12-12', amount: '34', reference: '000000000042' }] };
const start = () => ({ token: token(), action: 'start', mode: 'sim', confirmed: true, rev: 2, draft });

test('voice and chat offer portal review with coarse status and no login data', async () => {
  const input = cleanRequest({ messages: [{ role: 'user', content: 'Fill the portal' }],
    mission: { rev: 1, rowCount: 2, portal: { phase: 'otp', mode: 'sim', token: 'private example' } } });
  assert.deepEqual(input.mission.portal, { phase: 'otp', mode: 'sim' });
  const offer = { kind: 'mission', intent: 'portal_autopilot' };
  const reply = { content: 'Review the portal card.', tool_calls: [{ id: 'p', type: 'function',
    function: { name: 'propose_action', arguments: JSON.stringify({ ...offer, phone: 'discard' }) } }] };
  const chat = await converse(input, async () => reply);
  const events = [];
  await converseCall(input, async () => reply, e => events.push(e));
  for (const out of [chat, events.at(-1)]) assert.deepEqual(out.proposals, [offer]);
});

test('live consent, ownership, retries, closed sessions and fixed commands', async () => {
  let launches = 0, closes = 0;
  const agent = portalAgent({ liveEnabled: false, launch: async () => { launches++; return { close: () => closes++ }; } });
  const b = start();
  assert.equal((await agent.handle({ ...b, confirmed: false })).status, 400);
  assert.equal((await agent.handle({ ...b, mode: 'live' })).status, 403);
  assert.equal((await agent.handle({ ...b, draft: { ...draft, phone: 'case phone' } })).status, 400);
  assert.equal((await agent.handle({ ...b, url: 'https://example.org' })).status, 400);
  assert.equal((await agent.handle(b)).status, 202);
  assert.equal((await agent.handle(b)).status, 200);
  assert.equal((await agent.handle({ ...b, rev: b.rev + 1 })).status, 409);
  assert.equal((await agent.handle(start())).status, 409);
  assert.equal((await agent.handle({ token: token(), action: 'status' })).status, 404);
  assert.equal((await agent.handle({ token: b.token, action: 'submit', confirmed: true })).status, 409);
  await agent.handle({ token: b.token, action: 'stop' });
  assert.equal((await agent.handle(b)).status, 410);
  assert.equal(launches, 1);
  assert.equal(closes, 1);
});

test('acknowledgement requires one labelled receipt and preserves leading zeroes', () => {
  assert.equal(extractAcknowledgement('Complaint submitted\nAcknowledgement No.: 00123456789'), '00123456789');
  assert.equal(extractAcknowledgement('Complaint ID: 00123456789'), '00123456789');
  for (const text of ['UTR: 123456789012', 'My acknowledgement number: 12345678901', 'Acknowledgement no: pending',
    'Acknowledgement no: 12345678\nAcknowledgement no: 23456789']) assert.equal(extractAcknowledgement(text), null);
});

test('isolated Chromium checks public gate and fills both fixture payments through a disabled final action', async t => {
  const { page, close, entryReady } = await openPortal('sim', { headless: true });
  t.after(close);
  assert.equal(entryReady, true);
  const requests = [];
  page.on('request', r => requests.push(r.url()));
  await acceptTerms(page, 'sim');
  assert.equal(await page.getByLabel('Mobile number').inputValue(), '');
  assert.match(await photograph(page, 'sim', true), /^data:image\/jpeg;base64,/);
  // Separate local page fixtures. No login is attempted and no OTP or captcha answer is supplied.
  assert.match(await captchaImage(page, 'sim'), /^data:image\/png;base64,/);
  await page.reload();
  await page.evaluate(() => transactions());
  const incomplete = structuredClone(draft);
  incomplete.rows[0].reference = '';
  await assert.rejects(fillComplaint(page, 'sim', incomplete, () => {}), /required fields/);
  assert.equal(await page.getByRole('group', { name: 'Transaction 1' }).getByLabel('Transaction ID / UTR No.').inputValue(), '');

  await page.evaluate(() => { incident(); document.querySelector('textarea').value = 'Existing different account'; });
  await assert.rejects(fillComplaint(page, 'sim', draft, () => {}), /Review existing/);
  assert.equal(await page.locator('textarea').inputValue(), 'Existing different account');
  await page.evaluate(() => { incident(); document.querySelector('button').textContent = 'Register complaint'; });
  await assert.rejects(fillComplaint(page, 'sim', draft, () => {}));
  assert.equal(await page.getByRole('heading').innerText(), 'Incident details');
  await page.evaluate(() => {
    incident();
    const button = document.querySelector('button');
    button.setAttribute('aria-label', 'Next');
    button.textContent = 'Confirm & Submit';
  });
  await assert.rejects(fillComplaint(page, 'sim', draft, () => {}));
  assert.equal(await page.getByRole('heading').innerText(), 'Incident details');
  // Independent, read-only DOM fixture for a person who already submitted. No submit is performed.
  await page.setContent('<h1>Complaint confirmation</h1><dl><dt>Acknowledgement No.</dt><dd>00123456789</dd></dl>');
  assert.equal(await readReceiptLabel(page), '00123456789');
  await page.reload();
  await page.evaluate(() => {
    const original = window.complainant;
    window.complainant = () => {
      original();
      document.querySelector('main').insertAdjacentHTML('beforeend', '<label>Practice attachment<input type="file" required></label>');
    };
    financial();
  });
  const verified = [];
  const progress = {};
  const checkpoint = async title => {
    verified.push(title);
    assert.match(await photograph(page, 'sim'), /^data:image\/jpeg;base64,/);
  };
  await assert.rejects(fillComplaint(page, 'sim', draft, checkpoint, progress), /attach evidence/);
  await page.getByLabel('Practice attachment').setInputFiles({ name: 'sample.txt', mimeType: 'text/plain', buffer: Buffer.from('local fixture') });
  await fillComplaint(page, 'sim', draft, checkpoint, progress);
  const preview = await page.locator('pre').innerText();
  assert.match(preview, /Sample bank · 000000000041 · 2026-12-13 · 500\.25/);
  assert.match(preview, /Second sample bank · 000000000042 · 2026-12-12 · 34/);
  assert.equal(verified.filter(t => t === 'fraud amount').length, 2);
  assert.equal(await page.getByRole('button', { name: 'Confirm & Submit' }).isDisabled(), true);
  if (process.env.TURANT_GATE_SHOTS) {
    await mkdir(process.env.TURANT_GATE_SHOTS, { recursive: true });
    await page.screenshot({ path: join(process.env.TURANT_GATE_SHOTS, 'portal-preview-fixture.png') });
  }
  assert.ok(requests.every(url => url === 'https://portal-sim.invalid/'));
  await fillComplaint(page, 'sim', draft, () => assert.fail('preview should be read-only'));
});
