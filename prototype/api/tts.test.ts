import { expect, it, vi } from 'vitest';
import { GET } from './tts';
import { synthesize } from '../server/edgeSpeech';
import { saveVoice, selectedVoice, voicesFor } from '../src/lib/voiceChoice';

vi.mock('../server/edgeSpeech.ts', () => ({ synthesize: vi.fn(async () => Buffer.alloc(600)) }));

const request = (params: Record<string, string>) => GET(new Request('http://localhost/api/tts?' + new URLSearchParams(params),
  { headers: { 'x-turant': '1' } }));

it('uses the female default and accepts another listed voice for that same locale', async () => {
  expect((await request({ l: 'en-IN', t: 'Hello.' })).status).toBe(200);
  expect(synthesize).toHaveBeenLastCalledWith('Hello.', 'en-IN-NeerjaExpressiveNeural');
  expect((await request({ l: 'hi-IN', v: 'hi-IN-MadhurNeural', t: 'Hello.' })).status).toBe(200);
  expect(synthesize).toHaveBeenLastCalledWith('Hello.', 'hi-IN-MadhurNeural');
});

it.each([['en-IN', 'hi-IN-SwaraNeural'], ['hi-IN', 'invented'], ['constructor', ''], ['__proto__', 'x']])(
  'rejects invalid locale/voice pairs before synthesis', async (l, v) => {
    vi.mocked(synthesize).mockClear();
    expect((await request({ l, v, t: 'Hello.' })).status).toBe(400);
    expect(synthesize).not.toHaveBeenCalled();
  });

it('ignores stale stored choices and unknown locales', () => {
  vi.stubGlobal('localStorage', { getItem: () => 'retired' });
  try {
    expect(selectedVoice('hi-IN')).toBe('hi-IN-SwaraNeural');
    expect(voicesFor('constructor')).toBeUndefined();
  } finally { vi.unstubAllGlobals(); }
});

it('uses the Hindi fallback for Devanagari only when the selection permits Hindi', async () => {
  for (const [langs, voice] of [['en', 'en-IN-PrabhatNeural'], ['en,hi', 'hi-IN-MadhurNeural']]) {
    expect((await request({ l: 'en-IN', v: 'en-IN-PrabhatNeural', t: 'SBI बैंक', langs })).status).toBe(200);
    expect(synthesize).toHaveBeenLastCalledWith('SBI बैंक', voice);
  }
});

it('keeps the selected voice for the session if storage becomes read-only', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('read-only'); } });
  try {
    saveVoice('mr-IN', 'mr-IN-ManoharNeural');
    expect(selectedVoice('mr-IN')).toBe('mr-IN-ManoharNeural');
  } finally { vi.unstubAllGlobals(); }
});

it('POST proxies to the brain with the shared secret, and degrades to a status code', async () => {
  vi.resetModules();
  process.env.TURANT_BRAIN_URL = 'http://brain.test';
  process.env.TURANT_BRAIN_SECRET = 's'.repeat(32);
  const { POST } = await import('./tts');
  const make = (origin = 'http://localhost') => new Request('http://localhost/api/tts', { method: 'POST', headers: { origin }, body: JSON.stringify({ text: 'Hello' }) });
  const f = vi.fn(async () => new Response(new Uint8Array(900), { headers: { 'content-type': 'audio/mpeg' } }));
  vi.stubGlobal('fetch', f);
  try {
    const ok = await POST(make());
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('audio/mpeg');
    expect(f).toHaveBeenCalledWith('http://brain.test/tts', expect.objectContaining({ headers: expect.objectContaining({ 'x-turant-key': 's'.repeat(32) }) }));
    expect((await POST(make('https://evil.example'))).status).toBe(403);
    f.mockResolvedValueOnce(new Response('{}', { status: 429 }));
    expect((await POST(make())).status).toBe(429);
    f.mockRejectedValueOnce(new Error('down'));
    expect((await POST(make())).status).toBe(503);
  } finally { vi.unstubAllGlobals(); }
});
