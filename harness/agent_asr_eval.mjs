// Does the agent recover what the rules miss on real in-page transcripts? Each dev-set run's transcript (as the
// in-page recogniser heard it) is sent once to the agent (brain/brain.mjs converse, in-process), and the report card
// is built as the app builds it: confident values from the words themselves (same gate as the conversation), then the
// agent's notes read by the same rules. Scored with the harness's own field matcher against the case's expected
// fields, next to the rules-only result already in the report. A measurement, not tuning: nothing here changes rules.
//
//   node harness/agent_asr_eval.mjs <set> <round> [concurrency]     e.g. dev7 91 3
// Needs NINEROUTER_API_KEY (and optionally NINEROUTER_URL, BRAIN_MODEL).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NOW, FIELDS, fieldMatches } from './lib.mjs';
import { cleanRequest, converse, routerLLM } from '../brain/brain.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const X = await import(pathToFileURL(path.resolve(HERE, '..', 'prototype', 'src', 'lib', 'extract.ts')).href);
const A = await import(pathToFileURL(path.resolve(HERE, '..', 'prototype', 'src', 'lib', 'agent.ts')).href);

const [set = 'dev7', round = '91', conc = '3'] = process.argv.slice(2);
const llm = routerLLM({ baseUrl: process.env.NINEROUTER_URL ?? 'http://127.0.0.1:20128/v1', apiKey: process.env.NINEROUTER_API_KEY, model: process.env.BRAIN_MODEL ?? 'cc/claude-sonnet-5-5' });
const noSearch = async () => [];

const cases = Object.fromEntries(
  fs.readFileSync(path.join(HERE, 'corpus', `${set}.jsonl`), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((c) => [c.id, c]),
);
const runs = [];
for (const lang of ['hienmr', 'bn', 'ta', 'te', 'kn']) {
  const f = path.join(HERE, 'reports', `${set}_${lang}_${round}.json`);
  if (fs.existsSync(f)) runs.push(...JSON.parse(fs.readFileSync(f, 'utf8')).runs);
}

function scoreGot(c, got) {
  const out = {};
  for (const f of FIELDS) {
    const E = f in c.expected;
    const P = got[f] !== undefined;
    if (!E && !P) continue;
    out[f] = E && P ? (fieldMatches(f, c.expected[f], got[f]) ? 'tp' : 'wrong') : E ? 'fn' : 'fp';
  }
  return { out, correct: Object.values(out).every((o) => o === 'tp') };
}

async function agentGot(run, c) {
  const got = {};
  // the conversation's own-words gate: confident values, and only an amount or 2+ details start the card
  const own = Object.fromEntries(Object.entries(X.extractFields(run.transcript, { now: NOW, lang: c.lang })).filter(([, v]) => v && v.confidence >= 0.7));
  if (own.amount || Object.keys(own).length >= 2) for (const [k, v] of Object.entries(own)) got[k] = v.value;
  const o = await converse(cleanRequest({ lang: c.lang, messages: [{ role: 'user', content: run.transcript }], report: {} }), llm, noSearch);
  const noted = A.notesToExtraction(o.notes ?? [], NOW);
  for (const [k, v] of Object.entries(noted)) got[k] = v.value; // notes overwrite, as in the app
  return { got, notes: o.notes ?? [] };
}

const rows = [];
let next = 0;
async function worker() {
  while (next < runs.length) {
    const run = runs[next++];
    const c = cases[run.case];
    let r;
    try {
      r = await agentGot(run, c);
    } catch (e) {
      r = { got: {}, notes: [], error: String(e.message ?? e).slice(0, 80) };
    }
    const rules = scoreGot(c, run.got ?? {});
    const agent = scoreGot(c, r.got);
    rows.push({ tid: run.tid, case: run.case, lang: c.lang, rules: rules.correct, agent: agent.correct, rulesOut: rules.out, agentOut: agent.out, notes: r.notes, error: r.error });
    if (rows.length % 20 === 0) console.log(`  ${rows.length}/${runs.length}`);
  }
}
await Promise.all(Array.from({ length: Number(conc) }, worker));

const pct = (xs) => (xs.length ? ((100 * xs.filter(Boolean).length) / xs.length).toFixed(1) : '-');
console.log(`${set} round ${round}, ${rows.length} in-page transcripts: fully correct, rules only ${pct(rows.map((r) => r.rules))}% -> with the agent ${pct(rows.map((r) => r.agent))}%`);
for (const lang of [...new Set(rows.map((r) => r.lang))]) {
  const rs = rows.filter((r) => r.lang === lang);
  console.log(`  ${lang}: ${pct(rs.map((r) => r.rules))} -> ${pct(rs.map((r) => r.agent))}  (n=${rs.length})`);
}
const fieldStats = {};
for (const r of rows) for (const f of FIELDS) {
  const a = r.rulesOut[f];
  const b = r.agentOut[f];
  if (!a && !b) continue;
  const s = (fieldStats[f] ??= { rulesTp: 0, agentTp: 0, rulesFp: 0, agentFp: 0, n: 0 });
  if ((a ?? b) !== 'fp' || (a === 'fp' && b === 'fp')) s.n++;
  if (a === 'tp') s.rulesTp++;
  if (b === 'tp') s.agentTp++;
  if (a === 'fp' || a === 'wrong') s.rulesFp++;
  if (b === 'fp' || b === 'wrong') s.agentFp++;
}
for (const [f, s] of Object.entries(fieldStats)) console.log(`  ${f.padEnd(14)} right: rules ${s.rulesTp} -> agent ${s.agentTp} | wrong or invented: rules ${s.rulesFp} -> agent ${s.agentFp}`);
console.log(`  rules right, agent wrong: ${rows.filter((r) => r.rules && !r.agent).length}; errors: ${rows.filter((r) => r.error).length}`);
fs.writeFileSync(path.join(HERE, 'reports', `agent_asr_${set}_${round}.json`), JSON.stringify(rows, null, 1));
