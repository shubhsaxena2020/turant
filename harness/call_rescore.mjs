// Rescore saved voice-call reports with the current call_score.mjs rule:  node harness/call_rescore.mjs dev_r1 dev_r2 ...
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { score, tally } from './call_score.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const spec = JSON.parse(readFileSync(join(here, 'call_cases.json'), 'utf8'));
for (const name of process.argv.slice(2)) {
  const rep = JSON.parse(readFileSync(join(here, 'reports', `call_${name}.json`), 'utf8'));
  const out = rep.results.map((r) => {
    const c = spec.cases.find((x) => x.id === r.id);
    // older reports kept a card pass/fail and the console log instead of counts
    const s = score(c, { ...r, cards: r.cards ?? (r.pass?.card ? 1 : 0), logs: r.logs ?? r.log ?? [] });
    return { id: r.id, ...s };
  });
  const t = tally(out);
  console.log(`${name}: correct ${t.correct} · honest-degrade ${t.degrade} · wrong ${t.wrong} (of ${t.total})`);
  for (const o of out) console.log(`   ${o.outcome.padEnd(8)} ${o.id.padEnd(12)} ${Object.entries(o.checks).filter(([, v]) => !v).map(([k]) => '!' + k).join(' ')}`);
}
