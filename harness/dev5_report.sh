#!/usr/bin/env bash
# Score dev set 5 (new stories, corpus/dev5.jsonl) through the in-page models, by half (A = female voice, B = male) and condition.
#   bash dev5_report.sh <round>
set -u
cd "$(dirname "$0")"
R=${1:-x}
for p in hienmr:swift bn:bnsmall te:tebase kn:knbase ta:tasmall; do
  node run_eval.mjs --cases corpus/dev5.jsonl --plan plan_dev5_${p%%:*}.json --transcripts transcripts_${p##*:} --name dev5_${p%%:*}_$R --compare none >/dev/null 2>&1
done
node -e "
const R = '$R';
const runs = ['hienmr', 'bn', 'te', 'kn', 'ta'].flatMap((l) => require('./reports/dev5_' + l + '_' + R + '.json').runs.filter((r) => r.transcript !== undefined));
const cond = (tid) => (tid.match(/__(phone8k|fast|slow|pink10)__/) || [0, 'clean'])[1];
const pct = (a) => (a.length ? ((100 * a.filter((r) => r.correct).length) / a.length).toFixed(1) : '-');
const half = (r) => require('./plan_dev5.json').jobs.find((j) => j.tid === r.tid)?.half;
console.log('inpage n=' + runs.length, 'all', pct(runs), '| A', pct(runs.filter((r) => half(r) === 'A')), '| B', pct(runs.filter((r) => half(r) === 'B')), '|', ['clean', 'phone8k', 'fast', 'slow', 'pink10'].map((c) => c + ' ' + pct(runs.filter((r) => cond(r.tid) === c))).join('  '));
const by = {}; for (const r of runs) (by[r.lang] ??= []).push(r);
console.log('       ', Object.entries(by).map(([l, v]) => l + ' ' + pct(v)).join('  '));
const f = {}; for (const r of runs) for (const [k, v] of Object.entries(r.out || {})) if (v !== 'tp') f[k + ':' + v] = (f[k + ':' + v] || 0) + 1;
console.log('        misses', JSON.stringify(f));
"
