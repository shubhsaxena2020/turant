import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('.', import.meta.url));
export const cases = JSON.parse(fs.readFileSync(root + 'cases.json', 'utf8'));
export const human = JSON.parse(fs.readFileSync(root + 'human.json', 'utf8'));
export const clipId = (lang, text) => lang + '-' + createHash('sha256').update(text).digest('hex').slice(0, 12);
export const clips = [...new Map(cases.flatMap(c => [c.story, ...c.turns.map(t => t.text)].map(text => {
  const id = clipId(c.lang, text);
  return [id, { id, lang: c.lang, text }];
}))).values(), ...human];
if (process.argv[1] === fileURLToPath(import.meta.url)) fs.writeFileSync(root + 'manifest.json', JSON.stringify(clips, null, 2) + '\n');
