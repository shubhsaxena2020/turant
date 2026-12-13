import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMetrics, maskTail } from './admin.mjs';

test('counts turns, errors and latency per route', async () => {
  let t = 1000;
  const m = createMetrics({ now: () => t, model: 'm-1' });
  for (let i = 1; i <= 20; i++) m.record('/chat', 200, i * 10);
  m.record('/call', 200, 50); m.record('/stt', 503, 20); m.record('/evidence', 200, 5);
  m.agent('comms'); m.agent('comms'); m.agent('portal');
  t = 11000;
  const s = await m.snapshot({ stt: async () => true, model: async () => true, modelDown: () => false });
  assert.equal(s.uptime_s, 10);
  assert.equal(s.model.name, 'm-1');
  assert.equal(s.counters.chat_turns, 20);
  assert.equal(s.counters.call_turns, 1);
  assert.equal(s.counters.stt_requests, 1);
  assert.equal(s.counters.evidence_lookups, 1);
  assert.deepEqual(s.counters.agent_actions, { comms: 2, portal: 1 });
  assert.deepEqual(s.counters.errors, { '/stt': 1 });
  assert.equal(s.latency['/chat'].avg_ms, 105);
  assert.equal(s.latency['/chat'].p95_ms, 190);
  assert.equal(s.stt.ok, true);
});

test('health probes time out and failures show as not ok', async () => {
  const m = createMetrics();
  const s = await m.snapshot({ stt: () => new Promise(() => {}), model: async () => { throw new Error('x'); }, modelDown: () => false });
  assert.equal(s.stt.ok, false);
  assert.equal(s.model.ok, false);
});

test('event log keeps 30 newest, with fixed non-sensitive wording', async () => {
  const m = createMetrics();
  for (let i = 0; i < 40; i++) m.portal('preview');
  m.comms({ kind: 'email', provider: 'outbox', state: 'sending' });
  m.comms({ kind: 'phone', provider: 'ivr', state: 'on_hold', bank: 'SBI 9876543210', elapsed: 42 });
  const s = await m.snapshot();
  assert.equal(s.events.length, 30);
  assert.equal(s.events[0].summary, 'IVR call to SBI simulator: on hold 42 s');
  assert.equal(s.events[1].summary, 'Bank letter email queued (demo outbox)');
  assert.equal(s.events[2].summary, 'Portal rehearsal stopped at preview');
  const text = JSON.stringify(s.events);
  assert.doesNotMatch(text, /9876543210|@/);
});

test('maskTail shows at most four digits', () => {
  assert.equal(maskTail('123456789012'), '****9012');
  assert.equal(maskTail('12'), '****');
});
