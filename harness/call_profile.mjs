// Where the time goes between the end of the person's speech and Turant's first audio, per step (medians).
//   node harness/call_profile.mjs reports/call_dev_r12.json [~/.turant-brain.log]
// Needs a run with clips trimmed to their words (5 Dec evening on), so the clip end is the end of speech, and a build
// with the profiling marks (6a42d72 on). Steps, all in ms:
//   meter tail   end of speech -> the last frame the voice meter counted as voice
//   quiet wait   that frame -> the early Whisper reading starts (the 1.0 s pause rule)
//   whisper      the reading runs (in-page model)
//   end rule     reading back -> turn ended (250 ms guard; statements wait out the 1.8 s pause)
//   hand-off     turn ended -> the turn is sent (recording stopped, text handed to the call screen)
//   network      sent -> first answer text arrives, minus the brain's own time to its first sentence
//   brain        the brain's time to its first sentence (from the brain log, joined on the request id)
//   to audio     answer text arrived -> the answer starts playing (voice fetch; waits for "Okay." if it is playing)
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const [file, brainLog = join(homedir(), '.turant-brain.log')] = process.argv.slice(2);
const { results } = JSON.parse(readFileSync(file, 'utf8'));
const brainFirst = new Map();
try {
  for (const l of readFileSync(brainLog, 'utf8').split('\n')) {
    const m = l.match(/ first (\d+)ms .*rid (\w+)/);
    if (m) brainFirst.set(m[2], Number(m[1]));
  }
} catch {
  /* no brain log: network and brain stay together */
}
const med = (xs) => {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  return s.length ? Math.round(s[Math.floor((s.length - 1) / 2)]) : null;
};
const p90 = (xs) => {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  return s.length ? Math.round(s[Math.min(s.length - 1, Math.ceil(0.9 * s.length) - 1)]) : null;
};

const rows = [];
for (const r of results) {
  const rids = (r.log ?? []).map((l) => l.match(/\[turant-call\] request (\w+)/)?.[1]).filter(Boolean);
  r.turns.forEach((t, i) => {
    const marks = t.marks ?? [];
    const last = (ev) => marks.filter((m) => m.ev === ev).at(-1);
    const start = last('read-start');
    const back = marks.filter((m) => m.ev === 'read-back' && start && m.at >= start.at)[0];
    const end = last('turn-end');
    const row = { id: r.id, statement: !/\?\s*$/.test(t.heard ?? '') };
    if (start) {
      row.meterTail = start.at - start.ms;
      row.quietWait = start.ms;
    }
    if (start && back) row.whisper = back.at - start.at;
    if (back && end) row.endRule = end.at - back.at;
    if (end) row.handOff = t.asrMs - end.at;
    row.sent = t.asrMs;
    // the request id of this turn: single-turn cases only (the log keeps the last lines of the case)
    const rid = r.turns.length === 1 ? rids.at(-1) : undefined;
    const bf = rid != null ? brainFirst.get(rid) : undefined;
    if (Number.isFinite(t.firstAnswerMs)) {
      row.brain = bf;
      row.network = bf != null ? t.firstAnswerMs - bf : undefined;
      row.netBrain = t.firstAnswerMs;
    }
    if (Number.isFinite(t.answerAudioMs) && Number.isFinite(t.firstAnswerMs)) row.toAudio = t.answerAudioMs - t.firstAnswerMs;
    row.firstAudio = t.asrMs + t.firstWordMs; // usually the "Okay." ack
    row.answerAudio = Number.isFinite(t.answerAudioMs) ? t.asrMs + t.answerAudioMs : undefined;
    row.longTasks = marks.filter((m) => m.ev === 'long-task' && m.at > -15000 && m.at < t.asrMs).reduce((a, m) => a + m.ms, 0);
    rows.push(row);
  });
}

const keys = ['meterTail', 'quietWait', 'whisper', 'endRule', 'handOff', 'sent', 'network', 'brain', 'netBrain', 'toAudio', 'firstAudio', 'answerAudio', 'longTasks'];
const label = { sent: '= turn sent (end of speech -> sent)', netBrain: '= sent -> first answer text', firstAudio: '= end of speech -> first audio ("Okay.")', answerAudio: '= end of speech -> answer audio', longTasks: 'main-thread long tasks before send' };
for (const [name, set] of [['all turns', rows], ['statement turns', rows.filter((r) => r.statement)], ['question turns', rows.filter((r) => !r.statement)]]) {
  console.log(`\n${name} (n=${set.length})`);
  for (const k of keys) {
    const xs = set.map((r) => r[k]);
    const n = xs.filter(Number.isFinite).length;
    if (n) console.log(`  ${(label[k] ?? k).padEnd(44)} median ${String(med(xs)).padStart(6)}  p90 ${String(p90(xs)).padStart(6)}  (n=${n})`);
  }
}
