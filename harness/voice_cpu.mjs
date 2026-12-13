import { cpus } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

// Leave headroom for the shared GPU service and browser start-up on the demo laptop.
export async function waitForVoiceCpu(maxBusy = 0.45) {
  const sample = () => cpus().reduce(([idle, total], { times }) =>
    [idle + times.idle, total + Object.values(times).reduce((a, b) => a + b, 0)], [0, 0]);
  let previous = sample();
  for (;;) {
    await delay(2000);
    const current = sample();
    const idle = (current[0] - previous[0]) / (current[1] - previous[1]);
    if (1 - idle <= maxBusy) return Math.round((1 - idle) * 100);
    previous = current;
  }
}
