import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { evidenceVision, receiptFields } from './evidenceVision.mjs';

const box = [10, 150, 900, 250];
test('keeps only legible, bounded receipt fields and preserves leading zeros', () => {
  const result = receiptFields(JSON.stringify({ utr: { value: '000000000001', box }, amount: { value: '3500.25', box }, extra: 'ignore' }));
  assert.deepEqual(result, { amount: { value: '3500.25', box }, utr: { value: '000000000001', box } });
  assert.deepEqual(receiptFields(JSON.stringify({ amount: { value: '3500', box: [0, 0, 490, 1050] }, utr: { value: '123', box } })), { amount: null, utr: null });
  assert.deepEqual(receiptFields('No readable payment details.'), { amount: null, utr: null });
  assert.deepEqual(receiptFields(JSON.stringify({time:{value:'12/12/2026 10:45 IST', box}})).time, { value:'12/12/2026 10:45 IST', box });
  assert.equal(receiptFields(JSON.stringify({time:{value:'OTP 987654', box}})).time, undefined);
});
test('denies an unauthenticated, oversized or unsupported upload before contacting a model', async () => {
  for (const [auth, mime, length, expect] of [[false, 'image/png', 8, 401], [true, 'image/png', 1500001, 413], [true, 'text/plain', 8, 415]]) {
    const req = Object.assign(Readable.from([]), { method: 'POST', headers: { 'content-type': mime, 'content-length': length } });
    const status = await evidenceVision(req, null, { browser: false, secretOk: () => auth, allowed: () => true,
      send: (_, code) => code, request: () => assert.fail('unexpected call') });
    assert.equal(status, expect);
  }
});
test('sends a single image to 9Router with a deadline and no chat history', async () => {
  const req = Object.assign(Readable.from([Buffer.from('89504e470d0a1a0a', 'hex')]), { method: 'POST', headers: { 'content-type': 'image/png' } });
  const status = await evidenceVision(req, null, { browser: false, secretOk: () => true, allowed: () => true,
    router: { baseUrl: 'http://localhost/v1', apiKey: 'test' }, send: (_, code, data) => ({code, data}),
    request: async (url, options) => {
      assert.equal(url, 'http://localhost/v1/chat/completions');
      const body = JSON.parse(options.body);
      assert.equal(body.messages.length, 1); assert.equal(body.stream, false); assert.ok(options.signal);
      assert.equal(body.messages[0].content[1].image_url.url, 'data:image/png;base64,iVBORw0KGgo=');
      return Response.json({ choices: [{ message: { content: '{"amount":null,"utr":null}' } }] });
    } });
  assert.deepEqual(status, { code: 200, data: { amount: null, utr: null } });
});
