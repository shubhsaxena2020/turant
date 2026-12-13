import { afterEach, expect, it, vi } from 'vitest';
import { WebSpeechService, pauseFor } from './speech';
import { earlyReadingEnds, useBrowserWords } from './useListen';
import { extractFields } from './extract';

class Browser {
  static last: Browser;
  onend!: () => void;
  onresult!: (event: unknown) => void;
  onerror!: (e: { error: string }) => void;
  start = vi.fn();
  stop = () => this.onend();
  abort = () => this.onend();
  constructor() { Browser.last = this; }
  words(...parts: [string, boolean][]) {
    this.onresult({ resultIndex: 0, results: parts.map(([transcript, isFinal]) => ({ 0: { transcript, confidence: 0.8 }, isFinal })) });
  }
}
function listen(silenceMs?: number) {
  vi.useFakeTimers();
  vi.stubGlobal('window', { SpeechRecognition: Browser });
  const cb = { onInterim: vi.fn(), onFinal: vi.fn(), onEnd: vi.fn(), onError: vi.fn() };
  const handle = new WebSpeechService().listen('hi-IN', cb, { silenceMs });
  return { rec: Browser.last, cb, handle };
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('retains the last interim across a browser restart, then flushes exactly once on Done', () => {
  const { rec, cb, handle } = listen();
  rec.words(['I paid', true], ['five thousand', false]);
  rec.onend();
  expect(cb.onEnd).not.toHaveBeenCalled();
  rec.words(['through UPI', false]);
  rec.words(['through UPI yesterday', true]);
  handle.stop();
  expect(rec.start).toHaveBeenCalledTimes(2);
  expect(cb.onFinal.mock.calls.map(c => c[0])).toEqual(['I paid five thousand through UPI yesterday']);
});
it('does not merge separate final words with a shared character prefix', () => {
  const { rec, cb, handle } = listen();
  rec.words(['pay', true], ['payment failed', true]);
  handle.stop();
  expect(cb.onFinal.mock.calls[0][0]).toBe('pay payment failed');
});
it('delivers all phrases once when the native recognizer ends at several pauses', () => {
  const { rec, cb } = listen(1280);
  const phrases = ['Hey, can you hear me properly?', 'Explain to me about yourself,', 'what you do,', 'how you do it.'];
  for (const phrase of phrases) {
    rec.words([phrase, true]);
    rec.onend();
    vi.advanceTimersByTime(1200);
    expect(cb.onFinal).not.toHaveBeenCalled();
  }
  vi.advanceTimersByTime(80);
  expect(cb.onFinal).toHaveBeenCalledOnce();
  expect(cb.onFinal).toHaveBeenCalledWith(phrases.join(' '), 0.8);
});
it('bounds unsolicited restarts and preserves the original silence deadline', () => {
  const { rec, cb } = listen();
  rec.words(['My bank and', false]);
  vi.advanceTimersByTime(2200);
  rec.onend();
  vi.advanceTimersByTime(999);
  expect(cb.onEnd).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(cb.onEnd).toHaveBeenCalledTimes(1);
  const second = listen();
  for (let i = 0; i < 4; i++) second.rec.onend();
  expect(second.rec.start).toHaveBeenCalledTimes(3);
  expect(second.cb.onEnd).toHaveBeenCalledTimes(1);
});
it('does not restart after permission denial or deliver discarded words on abort', () => {
  const { rec, cb } = listen();
  rec.onerror({ error: 'not-allowed' });
  rec.onend();
  expect(rec.start).toHaveBeenCalledTimes(1);
  expect(cb.onError).toHaveBeenCalledWith('not-allowed');
  const second = listen();
  second.rec.words(['my bank', false]);
  second.handle.abort();
  expect(second.cb.onFinal).not.toHaveBeenCalled();
});
it('waits for a Hindi or English continuation and replays an incomplete confident result', () => {
  for (const text of ['I paid and', 'पैसे गए और', 'SBI se aur']) {
    expect(pauseFor(text, 1000)).toBe(3200);
    expect(earlyReadingEnds(text, 2200, 400)).toBe(false);
  }
  const solid = { text: 'from my bank', conf: 0.9 };
  expect(useBrowserWords(solid, true, true)).toBe(false);
  expect(useBrowserWords(solid, true, false)).toBe(true);
  expect(useBrowserWords(solid, false, true)).toBe(true);
});
it.each([['deṛh lakh rupees', 150000], ['पाँच हज़ार रुपये', 5000], ['pāñch hazār rupees', 5000],
  ['paanch hazaar rupees', 5000], ['डेढ़ लाख रुपये', 150000]] as const)('captures %s', (text, amount) => {
  expect(extractFields(text, { lang: 'hi-IN' }).amount?.value).toBe(amount);
});

it('retries without phrase bias when the selected recognizer rejects it', () => {
  vi.useFakeTimers();
  class WithHints extends Browser { phrases: unknown[] = []; }
  class Phrase { constructor(public phrase: string, public boost: number) {} }
  vi.stubGlobal('window', { SpeechRecognition: WithHints, SpeechRecognitionPhrase: Phrase });
  const cb = { onInterim: vi.fn(), onFinal: vi.fn(), onEnd: vi.fn(), onError: vi.fn() };
  const service = new WebSpeechService();
  const handle = service.listen('en-IN', cb);
  const rec = Browser.last as WithHints;
  expect(rec.phrases).toContainEqual(new Phrase('UTR', 2));
  rec.onerror({ error: 'phrases-not-supported' });
  rec.onend();
  expect(rec.start).toHaveBeenCalledTimes(2);
  expect(rec.phrases).toEqual([]);
  rec.words(['ten thousand rupees', true]);
  handle.stop();
  expect(cb.onError).not.toHaveBeenCalled();
  expect(cb.onFinal).toHaveBeenCalledWith('ten thousand rupees', 0.8);
  service.listen('en-IN', cb).abort();
  expect((Browser.last as WithHints).phrases).toEqual([]);
});
