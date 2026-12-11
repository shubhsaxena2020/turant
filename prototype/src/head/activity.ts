export const headState = { busy: false, level: 0, speaking: false, thinking: false };
export function micActivity(busy: boolean, level: number) {
  headState.level = level;
  if (headState.busy === busy) return;
  headState.busy = busy;
  window.dispatchEvent(new Event('turant-mic'));
}

export type Reaction = 'success' | 'error';
export function reactHead(detail: Reaction) {
  window.dispatchEvent(new CustomEvent('turant-reaction', { detail }));
}
export function previewFace(detail: number) {
  window.dispatchEvent(new CustomEvent('turant-face', { detail }));
}
export function haptic() {
  navigator.vibrate?.(14);
}
