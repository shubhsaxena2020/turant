import { afterEach, expect, it, vi } from 'vitest';
import { neuralVoice } from './voice';
import { resetElevenVoice } from './elevenVoice';

vi.mock('./brainResolver', () => ({ brainResolver: { resolve: async () => 'site' }, brainFetch: (...a: Parameters<typeof fetch>) => fetch(...a) }));

const audio = () => new Response(new Uint8Array(900), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
const buffer = { duration: 1, sampleRate: 8000, getChannelData: () => new Float32Array(8000).fill(0.2) };

function setup(eleven: () => Response) {
  vi.spyOn(neuralVoice, 'usable').mockReturnValue(true);
  vi.spyOn(neuralVoice, 'context').mockReturnValue({ decodeAudioData: async () => buffer } as unknown as AudioContext);
  const calls: string[] = [];
  vi.stubGlobal('document', { baseURI: 'http://localhost/' });
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push((init?.method ?? 'GET') + ' ' + String(url).split('?')[0]);
    return init?.method === 'POST' ? eleven() : audio();
  }));
  return calls;
}

afterEach(() => { resetElevenVoice(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('speaks with the ElevenLabs voice when /api/tts answers, without touching the Edge voice', async () => {
  const calls = setup(audio);
  expect(await neuralVoice.load('Please keep your receipt safe, ' + Math.random(), 'en-IN')).not.toBeNull();
  expect(calls).toEqual(['POST /api/tts']);
});

it('falls back to the Edge voice when /api/tts fails, and still returns audio', async () => {
  const calls = setup(() => new Response('{}', { status: 429 }));
  expect(await neuralVoice.load('Please keep your receipt safe, ' + Math.random(), 'en-IN')).not.toBeNull();
  expect(calls).toEqual(['POST /api/tts', 'GET /api/tts']);
});
