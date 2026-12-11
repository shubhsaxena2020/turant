export const headState = { busy: false, level: 0, speaking: false };
export function micActivity(busy: boolean, level: number) {
  headState.level = level;
  if (headState.busy === busy) return;
  headState.busy = busy;
  window.dispatchEvent(new Event('turant-mic'));
}
