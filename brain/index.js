// Node 24 treats an explicit directory argument to --test as a module entry point.
// Make "node --test brain/" run the same suites as automatic test discovery.
const { readdirSync } = require('node:fs');
for (const file of readdirSync(__dirname).filter(name => name.endsWith('.test.mjs')).sort()) {
  import('./' + file);
}
