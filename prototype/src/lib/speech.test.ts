import { afterEach, expect, it, vi } from 'vitest';
import { WebSpeechService } from './speech';

afterEach(() => vi.unstubAllGlobals());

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
