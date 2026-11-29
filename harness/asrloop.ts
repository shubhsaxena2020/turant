// Experiment, not in the app: measured on the 8 stuck in-page clips it unstuck 5 but fixed no report (-0 +0).
// Whisper sometimes gets stuck repeating one word or phrase ("tin tin tin tin ...") until the window ends,
// and everything said after that point is lost. When that happens the clip is decoded once more with
// repeated token runs blocked; the second result is used only if it has no such loop.

/** True when some 1-4 word phrase repeats back to back at least `min` times. */
export function hasLoop(text: string, min = 6): boolean {
  const w = text.toLowerCase().split(/[\s,.।]+/).filter(Boolean);
  const at = (i: number, n: number) => w.slice(i, i + n).join(' ');
  for (let n = 1; n <= 4; n++) {
    for (let s = 0; s < n; s++) {
      let run = 1;
      for (let i = s + n; i + n <= w.length; i += n) {
        run = at(i, n) === at(i - n, n) ? run + 1 : 1;
        if (run >= min) return true;
      }
    }
  }
  return false;
}

/** Extra decoding options for the second try: no run of this many tokens may appear twice. */
export const LOOP_RETRY = { no_repeat_ngram_size: 10 };
