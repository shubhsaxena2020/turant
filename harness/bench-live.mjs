// Paired connected-agent checks. Only fictional messages go to the existing model gateway.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
const root = path.resolve(here, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'turant-before-'));
const model = process.env.BRAIN_MODEL || 'cc/claude-sonnet-5-5';
if (!process.env.NINEROUTER_API_KEY) throw new Error('Fresh live checks require NINEROUTER_API_KEY.');
const config = { apiKey: process.env.NINEROUTER_API_KEY, baseUrl: process.env.NINEROUTER_URL || 'http://127.0.0.1:20128/v1', model };
const probes = [
  ['en','utr','What is a UTR?'], ['hi','bank','क्या पहले बैंक को फोन करूँ?'],
  ['hinglish','scam','Caller ne OTP manga, ye scam hai kya?'],
  ['en','skip','I would rather not share my UTR.'], ['en','correction','No, it was three pm yesterday.'],
  ['en','repeat','Please repeat the question.'],
];
const results = [];
try {
  for (const filename of ['brain.mjs','call.mjs','tools.mjs','search.mjs','helplines.json']) {
    fs.writeFileSync(path.join(temp,filename),execFileSync('git',['show','eab1a17:brain/'+filename],{cwd:root}));
  }
  for (const [version,dir] of [['before',temp],['after',path.join(root,'brain')]]) {
    const { converse, routerLLM } = await import(pathToFileURL(path.join(dir,'brain.mjs')));
    const { converseCall, routerStream } = await import(pathToFileURL(path.join(dir,'call.mjs')));
    for (const [i,[language,kind,text]] of probes.entries()) {
      const mode = i % 2 ? 'call' : 'chat';
      const previous = 'Which bank did you use?';
      const input = {lang: language==='en'?'en-IN':'hi-IN', report:{amount:'5000 rupees'},
        messages:[{role:'assistant',content:previous},{role:'user',content:text}]};
      const start = performance.now();
      let reply = '', notes = [], firstMs = null, failure;
      try {
        if (mode === 'chat') {
          ({reply,notes} = await converse(input,routerLLM(config),async()=>[]));
          firstMs=Math.round(performance.now()-start);
        } else {
          await converseCall(input,routerStream(config),e=>{
            if(e.t==='say' && firstMs===null) firstMs=Math.round(performance.now()-start);
            if(e.t==='done') {reply=e.reply;notes=e.notes;}
          },{search:async()=>({results:[],canned:null})});
        }
      } catch (e) { failure = e.name === 'TimeoutError' ? 'timeout' : 'gateway error'; }
      results.push({version,mode,language,kind,text,previous,reply,notes,firstMs,
        totalMs:Math.round(performance.now()-start),source:'text',...(failure?{failure}:{})});
    }
  }
  fs.writeFileSync(path.join(here,'reports/voice-live.json'),JSON.stringify({model,results},null,2)+'\n');
} finally {
  for (const name of fs.readdirSync(temp)) fs.unlinkSync(path.join(temp,name));
  fs.rmdirSync(temp);
}
