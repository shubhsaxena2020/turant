// Run with Node 24: node harness/voices/generate.mjs [--refresh].
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { synthesize } from '../../prototype/server/edgeSpeech.ts';
import catalog from '../../prototype/src/lib/voiceCatalog.json' with { type: 'json' };

const require = createRequire(new URL('../../prototype/package.json', import.meta.url));
const { MsEdgeTTS } = require('msedge-tts');
const root = new URL('../../prototype/public/voices/', import.meta.url);
const ids = ['greeting','okay','moment'];
const labels = ['Greeting','Acknowledgement','One moment'];
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const probe = file => Number(execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0',fileURLToPath(file)],{encoding:'utf8'}));

async function main() {
  const timeout = setTimeout(() => { console.error('Voice catalogue timed out'); process.exit(1); }, 15000);
  const available = await new MsEdgeTTS().getVoices().finally(() => clearTimeout(timeout));
  let count = 0;
  const sections = [];
  for (const [lang,group] of Object.entries(catalog)) {
    const added = available.filter(v => v.Locale===lang && !group.voices.some(choice => choice.id===v.ShortName));
    if (added.length) throw new Error('New Edge voices for '+lang+': '+added.map(v=>v.ShortName).join(', '));
    const cards = [];
    for (const [index, voice] of group.voices.entries()) {
      if (!available.some(v => v.ShortName===voice.id && v.Locale===lang && v.Gender===voice.gender))
        throw new Error('Voice absent from Edge list: '+voice.id);
      const dir = new URL(voice.id+'/',root);
      await mkdir(dir,{recursive:true});
      const tracks = [];
      const advice = ['payment','code'].filter(id => group[id]);
      for (const [i,id] of [...ids,...advice].entries()) {
        const dest = new URL(id+'.mp3',dir);
        if (!existsSync(dest) || process.argv.includes('--refresh')) {
          const tmp = new URL(id+'.part.mp3',dir);
          try {
            const stream = await synthesize(group[id],voice.id);
            const bytes = Buffer.from(await new Response(stream).arrayBuffer());
            await writeFile(tmp,bytes);
            if (!(probe(tmp) > 0.15)) throw new Error('Invalid audio: '+voice.id+' '+id);
            await rename(tmp,dest);
          } finally { await rm(tmp,{force:true}); }
        } else if (!(probe(dest) > 0.15)) throw new Error('Invalid audio: '+dest.pathname);
        count++;
        if (i >= ids.length) continue; // the voice picker compares the same three samples in every language
        tracks.push('<div><strong>'+labels[i]+'</strong><p lang="'+lang+'">'+escape(group[id])+'</p><audio controls preload="none" aria-label="'+voice.id+' '+labels[i]+'" src="../../prototype/public/voices/'+voice.id+'/'+id+'.mp3"></audio></div>');
      }
      cards.push('<article><h3>'+voice.id.slice(lang.length+1,-6)+' · '+voice.gender+(index===0?' · Default':'')+'</h3>'+tracks.join('')+'</article>');
      console.log(voice.id,'verified',count,'samples');
    }
    sections.push('<section id="'+lang+'"><h2>'+group.language+'</h2>'+cards.join('')+'</section>');
  }
  const template = await readFile(new URL('template.html',import.meta.url),'utf8');
  const links=Object.entries(catalog).map(([lang,g])=>'<a href="#'+lang+'">'+g.language+'</a>');
  await writeFile(new URL('index.html',import.meta.url),template.replace('<!--languages-->',links.join(' ')).replace('<!--voices-->',sections.join('\n')));
}
try { await main(); process.exit(0); }
catch (error) { console.error('Sample generation failed:',error.name, String(error.message).split('?')[0]); process.exit(1); }
