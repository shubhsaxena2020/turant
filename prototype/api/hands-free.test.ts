import React from 'react';
import { act, create } from 'react-test-renderer';
import { afterEach, expect, it, vi } from 'vitest';
import { ChatScreen } from '../src/screens/ChatScreen';
import { newReport } from '../src/lib/report';
import { askBrain } from '../src/lib/brain';

const mock = vi.hoisted(() => ({ start: vi.fn(), abort: vi.fn() }));
vi.mock('../src/lib/useListen', async importOriginal => ({
  ...await importOriginal(), useListen: () => ({ listening: false, start: mock.start, abort: mock.abort }),
}));
vi.mock('../src/lib/brain', async importOriginal => ({ ...await importOriginal(), askBrain: vi.fn() }));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('keeps the first exchange when the next hands-free result arrives', async () => {
  vi.stubGlobal('window', { scrollTo() {} });
  vi.stubGlobal('document', { documentElement: { scrollHeight: 0 } });
  askBrain.mockResolvedValue({ reply: { role: 'assistant', content: 'Which bank did you use?' }, notes: [], proposals: [] });
  const ui = { lang: 'en-IN', speakLang: 'en-IN', voice: true, quiet: true, t: key => key };
  let app;
  await act(async () => {
    app = create(React.createElement(ChatScreen, { ui, report: newReport('en-IN'), onChange() {}, onPrepare() {} }));
  });
  await act(async () => { app.root.findByProps({ 'data-testid': 'chat-mic' }).props.onClick(); });
  for (const text of ['I lost five thousand rupees.', 'It was my SBI account.']) {
    await act(async () => {
      const listen = mock.start.mock.lastCall[0];
      await listen.onOutcome({ kind: 'heard', text, confidence: 0.9 });
    });
  }
  expect(askBrain.mock.lastCall[0].map(m => m.content)).toEqual([
    'I lost five thousand rupees.', 'Which bank did you use?', 'It was my SBI account.',
  ]);
  await act(async () => app.unmount());
});

it('uses the repair in its bubble, the next request, and confident report fields', async () => {
  vi.stubGlobal('window', { scrollTo() {} });
  vi.stubGlobal('document', { documentElement: { scrollHeight: 0 } });
  const heard = 'I lost 5 rupees from my Axis Bank account.';
  const reply = { reply: { role: 'assistant', content: 'When did that happen?' }, notes: [], proposals: [] };
  askBrain.mockResolvedValueOnce({ ...reply, heard }).mockResolvedValueOnce(reply);
  const ui = { lang: 'en-IN', speakLang: 'en-IN', voice: true, quiet: true, t: key => key };
  const report = newReport('en-IN');
  report.fields.amount = { value: 4500, confidence: 1, source: 'typed' };
  report.fields.bank = { value: 'SBI', confidence: 1, source: 'voice' };
  const onChange = vi.fn();
  let app;
  await act(async () => { app = create(React.createElement(ChatScreen, { ui, report, onChange, onPrepare() {} })); });
  await act(async () => { app.root.findByProps({ 'data-testid': 'chat-mic' }).props.onClick(); });
  for (const text of ['I lost five rupees from ex is bank.', 'Yesterday afternoon.']) {
    await act(async () => { await mock.start.mock.lastCall[0].onOutcome({ kind: 'heard', text, confidence: 1 }); });
  }
  expect(app.root.findAllByProps({ 'data-testid': 'chat-you' }).map(b => b.findByType('p').children[0])).toEqual([heard, 'Yesterday afternoon.']);
  expect(askBrain.mock.lastCall[0][0].content).toBe(heard);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange.mock.lastCall[0].fields).toMatchObject({ bank: { value: 'Axis Bank', source: 'voice' }, amount: report.fields.amount });
  await act(async () => app.unmount());
});
