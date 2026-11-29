// EXPERIMENT (not in the app): audio clean-up before the in-page speech model (16 kHz mono PCM in, same out).
// Dev set 4 half A, in-page models: 37.5% with and without it (-4 +4), so the app does not use it.
//   - removes any DC offset;
//   - trims long silence at the start and end (keeps 0.3 s either side of the speech);
//   - levels the speech to about -20 dBFS (quiet phones and far-off speakers), never clipping.

const SR = 16000;
const FRAME = 320; // 20 ms

function frameRms(x: Float32Array): number[] {
  const out: number[] = [];
  for (let i = 0; i + FRAME <= x.length; i += FRAME) {
    let s = 0;
    for (let j = i; j < i + FRAME; j++) s += x[j] * x[j];
    out.push(Math.sqrt(s / FRAME));
  }
  return out;
}

export function prepAudio(pcm: Float32Array, opts: { trim?: boolean; level?: boolean } = {}): Float32Array {
  const { trim = true, level = true } = opts;
  if (pcm.length < SR / 2) return pcm;
  let mean = 0;
  for (let i = 0; i < pcm.length; i++) mean += pcm[i];
  mean /= pcm.length;
  let x = Float32Array.from(pcm, (v) => v - mean);
  const rms = frameRms(x);
  if (!rms.length) return x;
  const sorted = [...rms].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)];
  const loud = sorted[Math.floor(sorted.length * 0.95)];
  if (loud < 1e-4) return x; // silence: nothing to do
  // speech frames: clearly above the noise floor (a noisy clip has a high floor, so little is trimmed)
  const gate = Math.max(floor * 2.5, loud * 0.05);
  const active = rms.map((r) => r > gate);
  if (trim) {
    const first = active.indexOf(true);
    const last = active.lastIndexOf(true);
    if (first >= 0) {
      const pad = Math.round((0.3 * SR) / FRAME);
      const a = Math.max(0, first - pad) * FRAME;
      const b = Math.min(x.length, (last + 1 + pad) * FRAME);
      if (b - a >= SR / 2) x = x.slice(a, b);
    }
  }
  if (level) {
    const speech = rms.filter((_, i) => active[i]);
    const sp = speech.length ? Math.sqrt(speech.reduce((s, r) => s + r * r, 0) / speech.length) : loud;
    let peak = 0;
    for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
    const gain = Math.min(0.1 / Math.max(sp, 1e-5), 0.98 / Math.max(peak, 1e-5), 30);
    if (Math.abs(gain - 1) > 0.05) for (let i = 0; i < x.length; i++) x[i] *= gain;
  }
  return x;
}
