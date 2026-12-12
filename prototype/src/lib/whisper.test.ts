import { expect, it, vi } from 'vitest';

const pipeline = vi.hoisted(() => vi.fn());
vi.mock('@huggingface/transformers', () => ({ pipeline, env: {} }));
import { loadWhisper, modelSizeMb, transcribe } from './whisper';

it('retries the preferred language model after a temporary download failure', async () => {
  const stock = vi.fn(), swift = vi.fn();
  pipeline.mockRejectedValueOnce(new Error('download')).mockResolvedValueOnce(stock).mockResolvedValueOnce(swift);
  expect(await loadWhisper('hi-IN')).toBe(stock);
  expect(modelSizeMb('hi-IN')).toBe(100);
  expect(await loadWhisper('hi-IN')).toBe(swift);
  expect(pipeline.mock.calls.map(c => c[1])).toEqual([
    'Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX', 'onnx-community/whisper-base',
    'Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX',
  ]);
});

it('passes a Safari MP4 recorder blob through the WebKit AudioContext and mono 16 kHz resampling', async () => {
  const recording = new Blob([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])], { type: 'audio/mp4' });
  const decoded = { duration: 0.25 };
  const decodeAudioData = vi.fn().mockResolvedValue(decoded);
  const close = vi.fn().mockResolvedValue(undefined);
  const connect = vi.fn();
  const start = vi.fn();
  const source = { buffer: null, connect, start };
  const samples = new Float32Array([0.25, -0.25]);
  const destination = {};
  const offline = vi.fn(function () {
    return { destination, createBufferSource: () => source, startRendering: async () => ({ getChannelData: () => samples }) };
  });
  const asr = vi.fn().mockResolvedValue({ text: 'পাঁচশো টাকা' });
  pipeline.mockResolvedValueOnce(asr);
  vi.stubGlobal('window', { webkitAudioContext: function () { return { decodeAudioData, close }; } });
  vi.stubGlobal('OfflineAudioContext', offline);
  try {
    expect(await transcribe(recording, 'bn-IN')).toBe('পাঁচশো টাকা');
    expect(decodeAudioData).toHaveBeenCalledWith(await recording.arrayBuffer());
    expect(offline).toHaveBeenCalledWith(1, 4000, 16000);
    expect(source.buffer).toBe(decoded);
    expect(connect).toHaveBeenCalledWith(destination);
    expect(start).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(asr).toHaveBeenCalledWith(samples, expect.objectContaining({ language: 'bengali' }));
  } finally {
    vi.unstubAllGlobals();
  }
});
