import { expect, it } from 'vitest';
import { MicLevel, normalizeMicGain } from './micLevel';
import { pauseFor } from './speech';

it.each([0.00015, 0.004])('recognizes quiet syllables above a room floor of %s', floor => {
  const mic = new MicLevel();
  for (let t = 0; t < 1200; t += 40) mic.observe(floor * (1 + 0.12 * Math.sin(t)), t);
  expect(mic.heard).toBe(false);
  expect(mic.observe(floor * 4, 1200)).toBe(false);
  expect(mic.observe(floor * 4, 1240)).toBe(true);
  for (let t = 1280; t < 4500; t += 40) mic.observe(0, t);
  expect(mic.tooLow).toBe(false);
});

it('only hints after sustained low input, and clears the hint on speech', () => {
  const mic = new MicLevel();
  for (let t = 0; t < 2300; t += 40) mic.observe(0, t);
  expect(mic.tooLow).toBe(false);
  mic.observe(0, 2500);
  expect(mic.tooLow).toBe(true);
  mic.observe(0.0009, 2540);
  mic.observe(0.0009, 2580);
  expect(mic.tooLow).toBe(false);
});

it('ignores a modulated background but detects speech above it', () => {
  const mic = new MicLevel();
  for (let t = 0; t < 6000; t += 40)
    mic.observe(0.005 * (1 - 0.32 * Math.cos(t / 370)), t);
  expect(mic.heard).toBe(false);
  mic.observe(0.02, 6000);
  expect(mic.observe(0.02, 6040)).toBe(true);
});

it('raises soft samples proportionally, leaves loud samples and silence alone', () => {
  const quiet = normalizeMicGain(new Float32Array([0.002, -0.004]));
  expect(quiet[0]).toBeGreaterThan(0.002);
  expect(quiet[1]).toBeCloseTo(-2 * quiet[0]);
  expect(normalizeMicGain(new Float32Array([0, 1]))[1]).toBe(1);
  expect(normalizeMicGain(new Float32Array([0]))[0]).toBe(0);
});

it.each(['I paid ten', 'twenty thousand', 'ek lakh', 'एक लाख', 'ten thousand.', 'दस हजार।', 'UTR 1234'])('keeps the mic open after %s', text => {
  expect(pauseFor(text, 1200)).toBeGreaterThanOrEqual(3500);
});
