// Time from the end of the person's speech to Turant's first audio, split by statement and question turns.
//   node harness/call_latency.mjs reports/call_dev_r10.json [reports/call_dev_r11.json ...]
// end of speech -> first audio = asrMs (clip end -> turn sent) + firstWordMs (turn sent -> first spoken word).
// A turn is a "statement" when the app's own rule (asksSomething in prototype/src/lib/useListen.ts, copied here)
// says what was heard does not ask anything: those are the turns that wait the longer statement pause.
import { readFileSync } from 'node:fs';

function asksSomething(text) {
  const t = String(text ?? '').trim().toLowerCase();
  if (!t) return false;
  if (/[?？]["')\s]*$/.test(t)) return true;
  const parts = t.split(/[.!।]+\s+/).filter(Boolean);
  const last = parts[parts.length - 1] ?? t;
  return (
    /^(what|what's|how|why|where|when|who|whom|which|can|could|should|would|will|shall|is|are|am|do|does|did|was|were|have|has|tell me|give me|please|explain|help)\b/.test(last) ||
    /\b(kya|kaise|kab|kahan|kahaan|kyun|kyon|kaun|kitna|kitne|batao|bataiye|bataye|karoon|karun|karu|kijiye)\b/.test(last) ||
    /क्या|कैसे|कब|कहाँ|क्यों|कौन|कितना|बताइए|बताओ|करूँ|करूं/.test(last)
  );
}

const pct = (xs, p) => {
  if (!xs.length) return '-';
  const s = [...xs].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]);
};

for (const file of process.argv.slice(2)) {
  const { results } = JSON.parse(readFileSync(file, 'utf8'));
  const rows = { statement: [], question: [] };
  for (const r of results)
    for (const t of r.turns ?? [])
      if (Number.isFinite(t.asrMs) && Number.isFinite(t.firstWordMs)) rows[asksSomething(t.heard) ? 'question' : 'statement'].push(t.asrMs + t.firstWordMs);
  const line = (k) => `${k.padEnd(9)} n=${String(rows[k].length).padStart(2)}  median ${pct(rows[k], 50)} ms  p90 ${pct(rows[k], 90)} ms`;
  console.log(`${file}\n  ${line('statement')}\n  ${line('question')}`);
}
