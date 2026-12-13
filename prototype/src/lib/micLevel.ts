export const micConstraints: MediaTrackConstraints = {
  autoGainControl: true, noiseSuppression: true, echoCancellation: true, channelCount: 1,
};

/** Speech-band RMS, sampled about every 40 ms. Use a low percentile so a
 * person who starts during calibration still gets counted on the next syllable. */
export class MicLevel {
  floor = 0;
  heard = false;
  tooLow = false;
  quietFor = 0;
  private calibration: number[] = [];
  private started: number | undefined;
  private above = 0;
  private lastVoice = -Infinity;
  private lastSignal = 0;

  constructor(private readonly recorder = false) {}

  observe(rms: number, ms: number): boolean {
    this.started ??= ms;
    if (ms - this.started < 360 || !this.calibration.length) {
      this.calibration.push(rms);
      const sorted = [...this.calibration].sort((a, b) => a - b);
      this.floor = sorted[Math.floor((sorted.length - 1) * 0.2)];
    } else {
      const weight = rms < this.floor ? 0.22 : 0.002;
      this.floor += weight * (rms - this.floor);
    }
    // Train rumble and traffic can fluctuate by more than 4 dB over a syllable.
    // Keep the absolute threshold low for distant voices, but require ~8 dB
    // above a measured background before calling that fluctuation speech.
    // A quieter second phrase still belongs to the confirmed speaker after a breath.
    const release = this.recorder && this.heard && (ms - this.lastVoice <= 1300 || this.above > 0);
    const above = rms > Math.max(release ? 0.00035 : 0.00045, this.floor * (release ? 1.8 : 2.5));
    this.above = above ? this.above + 1 : 0;
    const voice = this.above >= 2;
    if (voice) this.lastVoice = ms;
    this.heard ||= voice;
    // Only measured quiet counts. The first frame of a possible new syllable
    // holds the deadline while the second frame confirms or rejects it.
    this.quietFor = !this.heard || above ? 0 : ms - this.lastVoice;
    if (rms >= 0.001 || voice) this.lastSignal = ms;
    this.tooLow = !this.heard && ms - Math.max(this.started, this.lastSignal) > 2400;
    return voice;
  }
}

/** Raise a quiet recording once, preserving dynamics and peak headroom.
 * Leave digital silence and already-loud recordings alone. */
export function normalizeMicGain(pcm: Float32Array): Float32Array {
  let sum = 0;
  let peak = 0;
  for (const x of pcm) {
    sum += x * x;
    peak = Math.max(peak, Math.abs(x));
  }
  if (peak < 0.0001) return pcm;
  const gain = Math.min(32, 0.90 / peak, 0.065 / Math.sqrt(sum / pcm.length));
  if (gain > 1) for (let i = 0; i < pcm.length; i++) pcm[i] *= gain;
  return pcm;
}
