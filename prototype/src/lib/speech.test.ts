import { afterEach, expect, it, vi } from 'vitest';
import { WebSpeechService } from './speech';

afterEach(() => vi.unstubAllGlobals());

it('only races a matching installed voice and ignores a start delivered after cancellation', async () => {
  const voices = [{ lang: 'en-US', localService: true }, { lang: 'hi-IN', localService: false }];
  const synth = { getVoices: () => voices, speak: vi.fn(), cancel: vi.fn() };
  const dispatchEvent = vi.fn();
  vi.stubGlobal('window', { speechSynthesis: synth, dispatchEvent });
  vi.stubGlobal('SpeechSynthesisUtterance', class {});
  const service = new WebSpeechService();
  expect(service.hasLocalVoice('Check the alert.', 'en-IN')).toBe(true);
  expect(service.hasLocalVoice('संदेश देखें।', 'en-IN')).toBe(false);
  const started = vi.fn();
  const spoken = service.deviceSpeak('Check the alert.', 'en-IN', started);
  const utterance = synth.speak.mock.calls[0][0];
  expect(utterance.voice).toBe(voices[0]);
  service.cancelDevice();
  utterance.onstart();
  await spoken;
  expect(started).not.toHaveBeenCalled();
  expect(dispatchEvent).not.toHaveBeenCalled();
});

it.each(['SpeechRecognition', 'webkitSpeechRecognition'])('starts %s without requiring local processing', (api) => {
  const start = vi.fn();
  class Recognition {
    start = start;
    onend?: () => void;
    abort() { this.onend?.(); }
  }
  vi.stubGlobal('window', { [api]: Recognition });
  const service = new WebSpeechService();
  expect(service.canListen).toBe(true);
  const onError = vi.fn();
  const handle = service.listen('hi-IN', { onInterim: vi.fn(), onFinal: vi.fn(), onEnd: vi.fn(), onError });
  try {
    expect(start).toHaveBeenCalledOnce();
    expect(onError).not.toHaveBeenCalled();
  } finally {
    handle.abort();
  }
});
