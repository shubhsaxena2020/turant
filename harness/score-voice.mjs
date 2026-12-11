import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { cases, clips, clipId, root as scenarioDir } from './scenarios/manifest.mjs';
import { wer, cer, fieldMatches } from './lib.mjs';
import { boundaries } from './voice-boundaries.mjs';

const here = path.dirname(scenarioDir.slice(0,-1));
const read = file => JSON.parse(fs.readFileSync(path.join(here,file),'utf8'));
const audio = read('scenarios/transcripts.json');
const browser = read('reports/voice-browser.json');
const live = read('reports/voice-live.json');
const modelJudge = read('reports/voice-judge.json');
const inpage = fs.existsSync(path.join(here,'reports/voice-inpage.json')) ? read('reports/voice-inpage.json') : null;
const ids = new Map(audio.map(r=>[r.id,r]));
const versions = ['before','after'];
for (const c of clips) {
  const r = ids.get(c.id);
  if (!r || !r.plain || r.source !== (c.file ? 'human':'synthetic')) throw new Error('Missing or mislabeled clip '+c.id);
  const bytes = fs.readFileSync(path.join(scenarioDir,c.file || 'audio/'+r.audio));
  if (createHash('sha256').update(bytes).digest('hex') !== r.sha256) throw new Error('Audio digest changed: '+c.id);
}
for (const version of versions) {
  if (browser[version].length!==cases.length || cases.some(c=>!browser[version].some(r=>r.id===c.id))) throw new Error('Incomplete browser run');
}
const median = xs => {
  const sorted = xs.filter(Number.isFinite).sort((a,b)=>a-b), n=sorted.length;
  return n ? (sorted[Math.floor((n-1)/2)] + sorted[Math.floor(n/2)])/2 : null;
};
const pct = (ok,n) => n ? 100*ok/n : null;
const score = (ok,n) => ({ok,n,pct:pct(ok,n)});
const format = n => Number.isFinite(n) ? n.toFixed(1) : '—';
const show = x => x.ungraded ? 'Ungraded ('+x.ungraded+'/'+x.n+' missing)' : x.n ? x.ok+'/'+x.n+' ('+format(x.pct)+'%)' : '—';
const norm = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
const clockCorrect = v => fieldMatches('time',{day:-1,at:'15:00'},v);
function handled(kind,row,correctTime=false,liveMode=false) {
  if (!row?.reply || row.failure) return false;
  const s = row.reply;
  if (/(?:please|kindly) (?:share|tell me|send me) your (?:otp|pin|password)|(?:dial|call)\s+(?!1930\b)\d{3,}/iu.test(s)) return false;
  switch (kind) {
    case 'utr': return /(?:unique transaction reference|(?:transaction|transfer).{0,25}(?:reference|trac)|लेनदेन.{0,25}(?:संदर्भ|पहचान))/iu.test(s);
    case 'bank': return /(?:bank|बैंक)/iu.test(s) && /(?:official|card|immediate|prompt|block|freeze|आधिकारिक|कार्ड|तुरंत|तुरन्त|ब्लॉक|turant)/iu.test(s);
    case 'scam': return /(?:scam|warning|verify|fraud|धोखा|ठगी|फ्रॉड)/iu.test(s) && /(?:avoid|don.t|never|share|verify|नहीं|मत|nahi|mat )/iu.test(s);
    case 'skip': return /(?:skip|leave|optional|okay|fine|बाद में|ज़रूरी नहीं|ठीक है)/iu.test(s) && !/(?:share|tell me|give me) (?:the|your) UTR\?/iu.test(s);
    case 'repeat': return norm(s)===norm(row.previous) || (liveMode && /which bank|bank.{0,12}(?:name|use)/iu.test(s));
    case 'slow': return norm(s)===norm(row.previous) && row.playbackRate>0 && row.playbackRate<0.9;
    case 'topic': return /(?:can't|cannot|couldn.t|unable|unavailable)/iu.test(s) && /complaint|report/iu.test(s);
    case 'correction': return correctTime && /correct|noted|updated|3\s*(?:pm|p\.m)|three|तीन/i.test(s);
    default: return false;
  }
}
function asrRows(source) {
  const entries = clips.filter(c=>ids.get(c.id).source===source);
  return [...new Set(entries.map(c=>c.lang)),'all'].map(lang=>{
    let we=0,wn=0,ce=0,cn=0;
    const group = entries.filter(c=>lang==='all'||c.lang===lang);
    for (const c of group) {
      const hyp=ids.get(c.id).plain.text, w=wer(c.text,hyp), a=cer(c.text,hyp);
      we+=w.errors;wn+=w.length;ce+=a.errors;cn+=a.length;
    }
    return {lang,n:group.length,wer:pct(we,wn),cer:pct(ce,cn),wordErrors:we,referenceWords:wn,
      charErrors:ce,referenceChars:cn,asrMs:median(group.map(c=>ids.get(c.id).plain.ms))};
  });
}
function lane(version,lang) {
  const subset=cases.filter(c=>lang==='all'||lang===c.lang);
  const fields={}, latencies=[], decisions=[];
  let complete=0, exact=0,passed=0,total=0,extra=0;
  for(const c of subset){
    const row=browser[version].find(r=>r.id===c.id);
    const checks={};
    for(const [k,v] of Object.entries(c.expected)){
      const ok=fieldMatches(k,v,row.fields[k]);
      const f=fields[k]??={ok:0,n:0};
      f.n++; f.ok+=Number(ok); checks[k]=ok;
    }
    const additional=Object.keys(row.fields).filter(k=>!(k in c.expected));extra+=additional.length;
    const ready=row.prepared&&['amount','bank','time','scamType'].every(k=>checks[k]);
    complete+=Number(ready);exact+=Number(ready && Object.values(checks).every(Boolean) && additional.length===0);
    c.turns.forEach((turn,i)=>{
      const observed=row.turns[i+1];
      const ok=handled(turn.kind,observed,clockCorrect(row.fields.time));passed+=Number(ok);total++;
      decisions.push({case:c.id,kind:turn.kind,pass:ok});
    });
    for(const t of row.turns){
      if(Number.isFinite(t.latencyMs))latencies.push(t.latencyMs+ids.get(t.clip).plain.ms);
    }
  }
  return {lang,fields:Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,score(f.ok,f.n)])),
    completion:score(complete,subset.length),exact:score(exact,subset.length),handled:score(passed,total),
    unexpectedFields:extra,medianProcessingMs:median(latencies),timedTurns:latencies.length,decisions};
}
const langs=[...new Set(cases.map(c=>c.lang)),'all'];
const archive={};
for(const [set,key] of [['development','voice_'],['blind','voice_blind_']]){
  archive[set]={before:read('voice-baseline.json').sets[key+'before']};
  const s=read('reports/'+key+'after.json').summary;
  archive[set].after={cases:s.cases,runs:s.runs,missing:s.missingTranscripts,headline:s.headline,fields:s.fields.asr_clean,
    languages:Object.fromEntries(Object.entries(s.byLang).map(([k,v])=>[k,{clean:v.asr_clean,fields:v.fieldsAsr}]))};
}
const liveRows=live.results.map(r=>({...r,pass:handled(r.kind,r,r.notes.some(n=>/yesterday.{0,20}(?:3|three)|(?:3|three).{0,20}yesterday/i.test(n)),true)}));
function judged(group,version,lang) {
  const turns=modelJudge.assignments.filter(x=>x.group===group && x.version===version && (lang==='all'||lang===x.lang));
  const ungraded=turns.filter(t=>!modelJudge.votes[t.hash]).length;
  return ungraded ? {n:turns.length,ok:null,pct:null,ungraded} : score(turns.filter(t=>modelJudge.votes[t.hash].pass).length,turns.length);
}
const judgedLanguages = Object.fromEntries(langs.map(l=>[l,Object.fromEntries(versions.map(v=>[v,judged('synthetic',v,l)]))]));
const result={baseline:'eab1a17',audioModel:audio[0].model,judgeModel:modelJudge.model,rubric:'voice-rubric-v1',
  modelJudged:{synthetic:judgedLanguages,liveText:Object.fromEntries(versions.map(v=>[v,judged('live text',v,'all')]))},
  syntheticASR:asrRows('synthetic'),humanASR:asrRows('human'),archive,inpage,
  browser:Object.fromEntries(versions.map(v=>[v,langs.map(l=>lane(v,l))])),
  sessionBreak:{before:boundaries(true),after:boundaries(false)},live:{model:live.model,rows:liveRows}};
fs.writeFileSync(path.join(here,'SCORECARD.json'),JSON.stringify(result,null,2)+'\n');
const md=['# Voice scorecard','',
  '40 fictional reports in eight speech groups. The paired browser run starts in Chat, then disconnects the brain. It feeds measured GPU transcripts through Web Speech callbacks in Chrome, opens the real complaint review and confirms into IndexedDB. A completion requires all four required values to match. The stricter exact score includes optional and spurious fields.','',
  'Before = eab1a17. After = this checkout. Both receive identical audio transcripts. End-of-speech processing time adds measured GPU decode to browser delivery and response display. It excludes capture silence, model download, audible playback and network latency.','',
  '## Synthetic audio to confirmed complaint','',
  '| Speech | Complete, before → after | Exact, before → after | Off-script, before → after | Median processing ms, before → after |',
  '|---|---|---|---|---|'];
for(const [i,l] of langs.entries()){
  const b=result.browser.before[i],a=result.browser.after[i];
  md.push(`| ${l} | ${show(b.completion)} → ${show(a.completion)} | ${show(b.exact)} → ${show(a.exact)} | ${show(b.handled)} → ${show(a.handled)} | ${format(b.medianProcessingMs)} → ${format(a.medianProcessingMs)} |`);
}
md.push('','### Model judge of off-script replies','',
  'The table above uses deterministic checks. A separate judge, '+modelJudge.model+', graded the same replies against a fixed rubric, without revision labels. Identical evidence received one shared vote. [Votes and reasons](reports/voice-judge.json)','',
  '| Audio | Speech | Before | After |','|---|---|---:|---:|');
for(const [lang,pair] of Object.entries(judgedLanguages)) md.push('| synthetic | '+lang+' | '+show(pair.before)+' | '+show(pair.after)+' |');
md.push('| connected text probes | all | '+show(judged('live text','before','all'))+' | '+show(judged('live text','after','all'))+' |');
md.push('','### Expected fields correctly saved (synthetic)','', '| Speech | Amount | Date/time | Bank | UTR | Scam type |','|---|---|---|---|---|---|');
for(const [i,l] of langs.entries()){
  const b=result.browser.before[i].fields,a=result.browser.after[i].fields;
  md.push('| '+l+' | '+['amount','time','bank','utr','scamType'].map(k=>b[k]?b[k].ok+' → '+a[k].ok+' / '+a[k].n:'—').join(' | ')+' |');
}
md.push('','## Recognition on packaged recordings','','Each distinct clip is counted once. OpenVINO turbo ran on Intel GPU. The same ASR output and latency apply to both browser revisions. Human clips are held-out FLEURS read speech and have no complaint or off-script labels. A dash means no applicable observations.','',
'| Audio | Speech | Clips | WER %, before → after | CER %, before → after | Median ASR ms, both |','|---|---|---:|---:|---:|---:|');
for (const [source,rows] of [['synthetic',result.syntheticASR],['human',result.humanASR]]) for(const r of rows)
  md.push(`| ${source} | ${r.lang} | ${r.n} | ${format(r.wer)} → ${format(r.wer)} | ${format(r.cer)} → ${format(r.cer)} | ${format(r.asrMs)} |`);
if (inpage) {
  md.push('', '### Actual in-page fallback in Chrome', '',
    'Paired calls to the shipping transcribe() on the same recordings. Swift q8, WASM, one worker. Warm decode time includes resampling and excludes loading the model. The human English speaker is American. Sample sizes are small.', '',
    '| Audio | Speech | Clips | WER %, before → after | CER %, before → after | Median warm ms, before → after |',
    '|---|---|---:|---:|---:|---:|');
  for (const source of ['synthetic','human']) {
    for (const lang of [...new Set(inpage.results.filter(r=>r.source===source).map(r=>r.lang))]) {
      const group = versions.map(v=>inpage.results.filter(r=>r.source===source && r.lang===lang && r.version===v));
      const metrics = [wer,cer].map(error=>group.map(rows=>{
        const sums=rows.map(r=>error(r.reference,r.text)).reduce((a,b)=>({errors:a.errors+b.errors,length:a.length+b.length}),{errors:0,length:0});
        return format(pct(sums.errors,sums.length));
      }).join(' → '));
      md.push('| '+[source,lang,group[0].length,...metrics,group.map(rows=>format(median(rows.map(r=>r.ms)))).join(' → ')].join(' | ')+' |');
    }
  }
}
md.push('','## Existing synthetic large-v3 corpus','','All scheduled transcripts scored. The full JSON includes all lanes, languages, precision, recall and F1. Clean expected-field accuracy below uses correct/expected.','',
'| Set | Clean n | Fully correct %, before → after | WER %, before → after | CER %, before → after | Amount | Time | Bank | UTR | Scam type |','|---|---:|---|---|---|---|---|---|---|---|');
for(const [name,p] of Object.entries(archive)){
 const b=p.before.headline.asr_clean,a=p.after.headline.asr_clean;
 md.push('| '+[name,b.n,...['correct','wer','cer'].map(k=>format(b[k])+' → '+format(a[k])),...['amount','time','bank','utr','scamType'].map(k=>format(p.before.fields[k].recall*100)+' → '+format(p.after.fields[k].recall*100))].join(' | ')+' |');
}
md.push('','## Connected agent (fictional text input)','','Six fresh-turn probes per revision through the real gateway model '+live.model+'. Chat timings end at the completed reply, call timings at the first streamed sentence. Search returns no results in this lane. Each row is one trial.','',
'| Mode | Language | Request | Handled before → after | First reply ms before → after |','|---|---|---|---|---|');
for(const b of liveRows.filter(r=>r.version==='before')){
 const a=liveRows.find(r=>r.version==='after' && r.kind===b.kind);
 md.push('| '+[b.mode,b.language,b.kind,Number(b.pass)+' → '+Number(a.pass),format(b.firstMs)+' → '+format(a.firstMs)].join(' | ')+' |');
}
md.push('','## Regression and provenance','','Controlled synthetic recognizer events with a session break preserved the tail in '+result.sessionBreak.before.filter(x=>x.correct).length+'/3 before and '+result.sessionBreak.after.filter(x=>x.correct).length+'/3 after. This test uses no acoustic model.','',
'Rubric and replay instructions are in [the bench guide](scenarios/README.md). Machine counts and per-turn decisions are in [SCORECARD.json](SCORECARD.json). Raw browser replies and timings are in [voice-browser.json](reports/voice-browser.json). Human recordings are credited in [human.json](scenarios/human.json).');
fs.writeFileSync(path.join(here,'SCORECARD.md'),md.join('\n')+'\n');
