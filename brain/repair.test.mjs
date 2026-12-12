import test from 'node:test';
import assert from 'node:assert/strict';
import { repairUtterance, routerRepair } from './repair.mjs';

const input = { heard: 'my ex is bank', question: 'Which bank?', lang: 'en-IN' };
const router = { baseUrl: 'http://router.test/v1/', apiKey: 'test' };

test('empty and single-word input skip the provider', async () => {
  let calls = 0;
  for (const heard of [undefined, '', '   ', '  hello  ']) {
    assert.equal(await repairUtterance({ heard }, () => ++calls), null);
  }
  assert.equal(calls, 0);
});

test('decodes fenced or plain JSON and preserves the repaired script', async () => {
  for (const body of ['{"text":"my Axis bank"}', '```json\n{"text":"my Axis bank"}\n```']) {
    assert.equal(await repairUtterance(input, () => body), 'my Axis bank');
  }
  assert.equal(await repairUtterance({ heard: 'मेरा एस बी आई बैंक' }, () => '{"text":"मेरा एसबीआई बैंक।"}'), 'मेरा एसबीआई बैंक।');
});

test('invalid JSON, empty, unchanged, disproportionately long or short text and provider errors give no repair', async () => {
  for (const body of [null, '{', '{}', 'null', '{"text":1}', '{"text":"  "}', '{"text":" MY EXIS  BANK "}', '{"text":"x"}', JSON.stringify({ text: 'abc'.repeat(20) })]) {
    assert.equal(await repairUtterance(input, () => body), null);
  }
  assert.equal(await repairUtterance(input, () => Promise.reject(new Error('offline'))), null);
});

test('long digit runs must match a complete original run', async () => {
  const question = { heard: 'my account number is 1234567890' };
  for (const n of ['1234567891', '123456', '१२३४५६']) {
    assert.equal(await repairUtterance(question, () => JSON.stringify({ text: 'my account is ' + n })), null);
  }
  const text = 'my account is 1234567890';
  assert.equal(await repairUtterance(question, () => JSON.stringify({ text })), text);
});

test('HTTP or network failure retries the fallback once with the same deadline', async t => {
  for (const fail of [() => new Response(null, { status: 429 }), () => { throw new Error('offline'); }]) {
    const requests = [];
    const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
      assert.equal(url, 'http://router.test/v1/chat/completions');
      requests.push(init);
      if (requests.length === 1) return fail();
      return Response.json({ choices: [{ message: { content: '{"text":"my Axis bank"}' } }] });
    });
    assert.equal(await repairUtterance(input, routerRepair(router)), 'my Axis bank');
    const bodies = requests.map(r => JSON.parse(r.body));
    assert.deepEqual(bodies.map(b => b.model), ['ocg/claude-haiku-5-5', 'cc/claude-haiku-5-5']);
    assert.deepEqual(bodies[0].messages[1], { role: 'user', content: 'Question asked: Which bank?\nHeard: my ex is bank' });
    assert.deepEqual([bodies[0].stream, bodies[0].temperature, bodies[0].max_tokens], [false, 0, 400]);
    assert.equal(requests[0].signal, requests[1].signal);
    fetch.mock.restore();
  }
});

test('a timeout during the fallback yields null under the original three-second budget', async t => {
  const deadline = new AbortController();
  const timeout = t.mock.method(AbortSignal, 'timeout', () => deadline.signal);
  let attempts = 0;
  const fetch = t.mock.method(globalThis, 'fetch', async (_url, { signal }) => {
    if (++attempts === 1) return new Response(null, { status: 503 });
    queueMicrotask(() => deadline.abort());
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  });
  assert.equal(await routerRepair(router)(input), null);
  assert.deepEqual(timeout.mock.calls.map(c => c.arguments), [[4500]]);
  assert.equal(fetch.mock.callCount(), 2);
});
