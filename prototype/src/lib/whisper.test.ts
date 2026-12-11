import { expect, it, vi } from 'vitest';

const pipeline = vi.hoisted(() => vi.fn());
vi.mock('@huggingface/transformers', () => ({ pipeline, env: {} }));
import { loadWhisper, modelSizeMb } from './whisper';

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
