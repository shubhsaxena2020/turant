import { afterEach, expect, it, vi } from 'vitest';
import { WebSpeechService } from './speech';

afterEach(() => vi.unstubAllGlobals());

it.each(['SpeechRecognition', 'webkitSpeechRecognition'])('starts %s without requiring local processing', (api) => {
  const start = vi.fn();
  let recognition: Recognition | undefined;
  class Recognition {
    lang = '';
    constructor() { recognition = this; }
    start = start;
    onend?: () => void;
    abort() { this.onend?.(); }
  }
  vi.stubGlobal('window', { [api]: Recognition });
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'turant.speechLanguages' ? '["ta-IN","hi-IN"]' : null });
  const service = new WebSpeechService();
  expect(service.canListen).toBe(true);
  const onError = vi.fn();
  const handle = service.listen('hi-IN', { onInterim: vi.fn(), onFinal: vi.fn(), onEnd: vi.fn(), onError });
  try {
    expect(start).toHaveBeenCalledOnce();
    expect(recognition?.lang).toBe('ta-IN');
    expect(onError).not.toHaveBeenCalled();
  } finally {
    handle.abort();
  }
});
