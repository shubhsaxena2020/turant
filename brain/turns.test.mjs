// node --test brain/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { turnRunner } from './turns.mjs';
import { converseCall } from './call.mjs';

const call = (name, a) => ({ id: 'c' + Math.random(), type: 'function', function: { name, arguments: JSON.stringify(a) } });

test('a retried turn (same turn id) runs the model and its actions once, and both attempts get the same events', async () => {
  let rounds = 0;
  // one model round that notes the loss and opens the complaint, slow enough that the retry arrives mid-run
  const llm = async (messages, tools, onText) => {
    rounds++;
    if (messages.some((m) => m.role === 'tool')) return { content: '' };
    await new Promise((ok) => setTimeout(ok, 30));
    onText('I am sorry. Please call 1930 now.');
    return { content: 'I am sorry. Please call 1930 now.', tool_calls: [call('note_report', { facts: 'I lost 5000 rupees from SBI yesterday.' }), call('prepare_complaint', {})] };
  };
  const input = { messages: [{ role: 'user', content: 'I lost 5000 from SBI yesterday' }], lang: 'en-IN', report: {} };
  const run = turnRunner(1000);
  const first = [];
  const second = [];
  const deps = { search: async () => ({ results: [], canned: null }) };
  const a = run('turn-1', (emit) => converseCall(input, llm, emit, deps), (e) => first.push(e));
  await new Promise((ok) => setTimeout(ok, 5));
  const b = run('turn-1', (emit) => converseCall(input, llm, emit, deps), (e) => second.push(e));
  await Promise.all([a, b]);
  const roundsAfterOne = rounds;
  assert.ok(roundsAfterOne >= 1);
  assert.deepEqual(second, first);
  const done = first.filter((e) => e.t === 'done');
  assert.equal(done.length, 1);
  assert.equal(done[0].action, 'prepare');
  assert.equal(done[0].notes.length, 1);
  // a late third attempt after the run ended: replayed, the model is not called again
  const third = [];
  await run('turn-1', () => assert.fail('ran twice'), (e) => third.push(e));
  assert.deepEqual(third, first);
  assert.equal(rounds, roundsAfterOne);
});

test('different turn ids, or none, each run', async () => {
  const run = turnRunner(1000);
  let n = 0;
  const start = async (emit) => (n++, emit({ t: 'done' }));
  await run('a', start, () => {});
  await run('b', start, () => {});
  await run('', start, () => {});
  await run('', start, () => {});
  assert.equal(n, 4);
});

test('a failed run fails for an attempt waiting on it, and a later retry runs again', async () => {
  const run = turnRunner(1000);
  let n = 0;
  const start = async () => {
    n++;
    await new Promise((ok) => setTimeout(ok, 20));
    throw new Error('llm 503');
  };
  const a = run('x', start, () => {});
  const b = run('x', start, () => {});
  await assert.rejects(a, /503/);
  await assert.rejects(b, /503/);
  assert.equal(n, 1);
  await assert.rejects(run('x', start, () => {}), /503/);
  assert.equal(n, 2);
});
