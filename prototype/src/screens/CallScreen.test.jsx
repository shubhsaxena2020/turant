import React from 'react';
import { act, create } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { newReport } from '../lib/report';
import { CallScreen } from './CallScreen';

const call = vi.hoisted(() => ({ listen: vi.fn(), arm: vi.fn(), open: vi.fn(), cutIn: null, finish: null, sentences: [] }));
vi.mock('../lib/brain', () => ({ brainAvailable: async () => true }));
vi.mock('../head/ModelIcon', () => ({ ModelIcon: () => null }));
vi.mock('../lib/voice', () => ({ neuralVoice: { unlock: vi.fn(), prefetch: vi.fn(), usable: () => false } }));
vi.mock('../lib/useListen', () => ({ useListen: () => ({ start: call.listen, abort: vi.fn(), bars: [] }) }));
vi.mock('../components/actions/useActionCards', () => ({ useActionCards: () => ({ cards: [], reset: vi.fn() }) }));
vi.mock('../components/MissionController', () => ({ useMission: () => ({
  enabled: true, capture: () => () => true, cancel: vi.fn(), hear: async () => 'Call 1930 and keep the acknowledgement.',
}) }));
vi.mock('../lib/call', () => ({
  ackFor: () => 'Okay.',
  SentenceVoice: class {
    add(text) {
      this.speaking = true;
      call.sentences.push(text);
      this.done = new Promise(resolve => { call.finish = resolve; });
    }
    idle() { return this.done; }
    stop() { this.speaking = false; call.finish?.(); }
  },
  BargeIn: class {
    constructor(cutIn) { call.cutIn = cutIn; }
    open = call.open;
    arm = call.arm;
    disarm() {}
    close() {}
  },
}));

let view;
beforeEach(() => {
  vi.stubGlobal('window', { scrollTo() {} });
  vi.stubGlobal('document', { documentElement: { scrollHeight: 0 } });
  call.sentences.length = 0;
  vi.clearAllMocks();
});
afterEach(() => {
  if (view) act(() => view.unmount());
  vi.unstubAllGlobals();
});
async function startCall(monitorAvailable) {
  call.open.mockResolvedValue(monitorAvailable);
  const ui = { speakLang: 'en-IN', lang: 'en-IN', t: x => x };
  await act(async () => { view = create(<CallScreen ui={ui} report={newReport('en-IN')} />); });
  const mic = view.root.findByProps({ testId: 'call-mic' });
  await act(async () => { mic.props.onPress(); });
  return mic;
}

it('interrupts a local case answer through the call monitor and starts exactly one new listening turn', async () => {
  const mic = await startCall(true);
  expect(mic.props.label).toContain('talk or tap');
  await act(async () => { call.finish(); });
  await act(async () => { call.listen.mock.lastCall[0].onOutcome({ kind: 'heard', text: "What's left?" }); });
  expect(call.sentences).toContain('Call 1930 and keep the acknowledgement.');
  expect(call.arm).toHaveBeenCalledTimes(2);
  await act(async () => { call.cutIn(); });
  expect(call.listen).toHaveBeenCalledTimes(2);
  expect(call.listen.mock.lastCall[0].silenceMs).toBe(1800);
});

it('offers tap interruption when the browser cannot open a playback monitor', async () => {
  const mic = await startCall(false);
  expect(mic.props.label).toBe('Speaking · tap to interrupt');
  expect(call.arm).not.toHaveBeenCalled();
  await act(async () => { mic.props.onPress(); });
  expect(call.listen).toHaveBeenCalledTimes(1);
});
