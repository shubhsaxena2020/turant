#!/usr/bin/env bash
# Score dev set 4: server large-v3 and the in-page models, by half (A = analysis, B = check) and by condition.
#   bash dev4_report.sh <round>     writes reports/dev4_*<round>.json and prints a summary
set -u
cd "$(dirname "$0")"
R=${1:-x}
node run_eval.mjs --plan plan_dev4.json --transcripts transcripts_dev4lv3 --name dev4_lv3_$R --compare none >/dev/null 2>&1
for p in hienmr:swift bn:bnsmall te:tebase kn:knbase ta:tasmall; do
  node run_eval.mjs --plan plan_dev4_${p%%:*}.json --transcripts transcripts_${p##*:} --name dev4_${p%%:*}_$R --compare none >/dev/null 2>&1
done
node -e "
const fs = require('fs');
const R = '$R';
const sets = ['dev4_lv3_' + R, ...['hienmr', 'bn', 'te', 'kn', 'ta'].map((l) => 'dev4_' + l + '_' + R)];
const half = (tid) => (/Emma|William/.test(tid) ? 'A' : 'B');
const cond = (tid) => (tid.match(/__(phone8k|fast|slow|pink10)__/) || [0, 'clean'])[1];
const pct = (a) => (a.length ? ((100 * a.filter((r) => r.correct).length) / a.length).toFixed(1) : '-');
const all = { lv3: [], inpage: [] };
for (const s of sets) {
  if (!fs.existsSync('reports/' + s + '.json')) { console.log(s, 'missing'); continue; }
  const runs = require('./reports/' + s + '.json').runs.filter((r) => r.transcript !== undefined);
  (s.startsWith('dev4_lv3') ? all.lv3 : all.inpage).push(...runs);
}
for (const [k, runs] of Object.entries(all)) {
  console.log(k.padEnd(7), 'n=' + runs.length, '| A', pct(runs.filter((r) => half(r.tid) === 'A')), '| B', pct(runs.filter((r) => half(r.tid) === 'B')),
    '|', ['clean', 'phone8k', 'fast', 'slow', 'pink10'].map((c) => c + ' ' + pct(runs.filter((r) => cond(r.tid) === c))).join('  '));
  const byLang = {};
  for (const r of runs) (byLang[r.lang] ??= []).push(r);
  console.log('        ', Object.entries(byLang).map(([l, v]) => l + ' ' + pct(v)).join('  '));
}
"
