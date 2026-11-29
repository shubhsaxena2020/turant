#!/usr/bin/env bash
# Dev set 4, one half: in-page models without vs with the audio clean-up (--prep). bash dev4_compare.sh <A|B> <tag>
set -u
cd "$(dirname "$0")"
H=${1:-A}; T=${2:-x}
for p in hienmr:swift bn:bnsmall te:tebase kn:knbase ta:tasmall; do
  n=${p%%:*}; m=${p##*:}
  node run_eval.mjs --plan plan_dev4${H}_$n.json --transcripts transcripts_$m --name dev4${H}_${n}_base_$T --compare none >/dev/null 2>&1
  node run_eval.mjs --plan plan_dev4${H}_$n.json --transcripts transcripts_${m}_prep --name dev4${H}_${n}_prep_$T --compare none >/dev/null 2>&1
done
node -e "
const H = '$H', T = '$T';
const load = (k) => ['hienmr', 'bn', 'te', 'kn', 'ta'].flatMap((n) => require('./reports/dev4' + H + '_' + n + '_' + k + '_' + T + '.json').runs.filter((r) => r.transcript !== undefined));
const base = load('base'), prep = load('prep');
const cond = (t) => (t.match(/__(phone8k|fast|slow|pink10)__/) || [0, 'clean'])[1];
const pct = (a) => (a.length ? ((100 * a.filter((r) => r.correct).length) / a.length).toFixed(1) : '-');
for (const [k, R] of [['base', base], ['prep', prep]]) console.log(k, 'n=' + R.length, 'all', pct(R), '|', ['clean', 'phone8k', 'fast', 'slow', 'pink10'].map((c) => c + ' ' + pct(R.filter((r) => cond(r.tid) === c))).join('  '), '|', ['hi', 'en', 'mr', 'bn', 'te', 'kn', 'ta'].map((l) => l + ' ' + pct(R.filter((r) => r.lang === l))).join(' '));
const b = new Map(base.map((r) => [r.tid, r.correct]));
const lost = prep.filter((r) => b.get(r.tid) && !r.correct).map((r) => r.tid), won = prep.filter((r) => b.get(r.tid) === false && r.correct).map((r) => r.tid);
console.log('prep vs base: -' + lost.length, '+' + won.length, '| lost', lost.join(' '), '| won', won.join(' '));
"
