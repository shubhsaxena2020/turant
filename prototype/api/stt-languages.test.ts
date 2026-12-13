import { afterEach, expect, it, vi } from 'vitest';
import { saveSpeechLanguages } from '../src/lib/speechLanguages';
import { brainResolver } from '../src/lib/brainResolver';
import { transcribe } from '../src/lib/whisper';
import { transcribeRemote } from '../../brain/stt.mjs';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it('carries the device choice on a recording through the site proxy and brain transcriber to the Whisper query', async () => {
  const data = new Map();
  vi.stubGlobal('localStorage', { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) });
  saveSpeechLanguages(['ta-IN', 'hi-IN']);
  vi.stubEnv('TURANT_BRAIN_URL', 'http://brain.test');
  vi.stubEnv('TURANT_BRAIN_SECRET', 'unit-test');
  const { POST } = await import('./stt');
  vi.spyOn(brainResolver, 'resolve').mockResolvedValue('site');
  vi.spyOn(brainResolver, 'sttReady').mockReturnValue(true);
  vi.stubGlobal('window', { AudioContext: class {
    async decodeAudioData() { return { duration: 1 }; }
    async close() {}
  } });
  vi.stubGlobal('OfflineAudioContext', class {
    createBufferSource() { return { connect() {}, start() {} }; }
    async startRendering() { return { getChannelData: () => new Float32Array(16000) }; }
  });
  const hops: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const u = new URL(url, 'https://site.test');
    hops.push(u.pathname + ':' + u.searchParams.get('langs'));
    if (u.pathname === '/api/stt') return POST(new Request(u, { ...init, headers: { origin: u.origin } }));
    expect(u.host).toBe('brain.test');
    const out = await transcribeRemote(Buffer.from(init.body as ArrayBuffer), { langs: u.searchParams.get('langs') }, {
      env: { KAGGLE_SPEECH_KEY: 'unit-test' },
      fetchFn: async (gpu: string) => {
        if (gpu.endsWith('/health')) return Response.json({ ok: true });
        hops.push('whisper:' + new URL(gpu).searchParams.get('langs'));
        return Response.json({ text: 'வணக்கம்' });
      },
    });
    return Response.json(out);
  });
  expect(await transcribe(new Blob(['fixture']), 'ta-IN')).toBe('வணக்கம்');
  expect(hops).toEqual(['/api/stt:ta,hi', '/stt:ta,hi', 'whisper:ta,hi']);
});
