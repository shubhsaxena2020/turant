import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

// The app ships its own copy because only prototype/ is deployed; it must match the brain's sourced table.
it('matches brain/helplines.json', () => {
  const brain = fileURLToPath(new URL('../../../brain/helplines.json', import.meta.url));
  if (!existsSync(brain)) return;
  const app = fileURLToPath(new URL('./helplines.json', import.meta.url));
  expect(JSON.parse(readFileSync(app, 'utf8'))).toEqual(JSON.parse(readFileSync(brain, 'utf8')));
});
