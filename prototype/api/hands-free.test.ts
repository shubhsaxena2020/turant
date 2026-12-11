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
