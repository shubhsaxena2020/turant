import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { openPortal, fillComplaint, extractAcknowledgement, acceptTerms, photograph, captchaImage } from './portalBrowser.mjs';
import { portalAgent } from './portalAgent.mjs';

const token = () => randomBytes(32).toString('hex');
const draft = { story: 'I am reviewing my sample payments.', time: '2026-12-13 09:20', suspectPhone: '',
  rows: [{ bank: 'Sample bank', date: '2026-12-13', amount: '500.25', reference: '000000000041' },
    { bank: 'Second sample bank', date: '2026-12-12', amount: '34', reference: '' }] };
const start = () => ({ token: token(), action: 'start', mode: 'sim', confirmed: true, rev: 2, draft });

test('live consent, ownership, retries, expiry and fixed commands', async () => {
  let launches = 0, closes = 0;
  const agent = portalAgent({ liveEnabled: false, launch: async () => { launches++; return { close: () => closes++ }; } });
  const b = start();
  assert.equal((await agent.handle({ ...b, confirmed: false })).status, 400);
  assert.equal((await agent.handle({ ...b, mode: 'live' })).status, 403);
  assert.equal((await agent.handle({ ...b, draft: { ...draft, phone: 'case phone' } })).status, 400);
  assert.equal((await agent.handle({ ...b, url: 'https://example.org' })).status, 400);
  assert.equal((await agent.handle(b)).status, 202);
  assert.equal((await agent.handle(b)).status, 200);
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
  for (const text of ['UTR: 123456789012', 'My acknowledgement number: 12345678901', 'Acknowledgement no: pending',
    'Acknowledgement no: 12345678\nAcknowledgement no: 23456789']) assert.equal(extractAcknowledgement(text), null);
});

test('isolated Chromium checks public gate and fills both fixture payments through a disabled final action', async t => {
  const { page, close } = await openPortal('sim', { headless: true });
  t.after(close);
  const requests = [];
  page.on('request', r => requests.push(r.url()));
  await acceptTerms(page, 'sim');
  assert.equal(await page.getByLabel('Mobile number').inputValue(), '');
  assert.match(await photograph(page, 'sim', true), /^data:image\/jpeg;base64,/);
  // Separate local page fixtures. No login is attempted and no OTP or captcha answer is supplied.
  await page.evaluate(() => challenge());
  assert.match(await captchaImage(page, 'sim'), /^data:image\/png;base64,/);
  await page.reload();
  await page.evaluate(() => incident());
  const verified = [];
  await fillComplaint(page, 'sim', draft, title => verified.push(title));
  const preview = await page.locator('pre').innerText();
  assert.match(preview, /Sample bank · 000000000041 · 2026-12-13 · 500\.25/);
  assert.match(preview, /Second sample bank ·  · 2026-12-12 · 34/);
  assert.equal(verified.filter(t => t === 'fraud amount').length, 2);
  assert.equal(await page.getByRole('button', { name: 'Confirm & Submit' }).isDisabled(), true);
  assert.ok(requests.every(url => url === 'https://portal-sim.invalid/'));
  await fillComplaint(page, 'sim', draft, () => assert.fail('preview should be read-only'));

  await page.evaluate(() => { incident(); document.querySelector('textarea').value = 'Existing different account'; });
  await assert.rejects(fillComplaint(page, 'sim', draft, () => {}), /Review existing/);
  assert.equal(await page.locator('textarea').inputValue(), 'Existing different account');
  await page.evaluate(() => { incident(); document.querySelector('button').textContent = 'Register complaint'; });
  await assert.rejects(fillComplaint(page, 'sim', draft, () => {}));
  assert.equal(await page.getByRole('heading').innerText(), 'Incident details');
});

