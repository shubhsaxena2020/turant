// Replay browser result/end events against both revisions. No microphone or model is involved.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(new URL('../prototype/package.json', import.meta.url));
const { transformSync } = require('esbuild');
const frames = [
  ['I lost five thousand', 'through SBI yesterday'],
  ['मेरे पैसे कटे और', 'बैंक एसबीआई था'],
  ['paanch hazaar gaye aur', 'kal shaam hua'],
];
export function boundaries(before) {
  const path = 'prototype/src/lib/speech.ts';
  const source = before ? execFileSync('git', ['show', 'eab1a17:' + path], { cwd: root, encoding: 'utf8' })
    : readFileSync(root + path, 'utf8');
  let recognizer;
  class Recognition {
    constructor() { recognizer = this; }
    start() { this.active = true; }
    stop() { this.active = false; this.onend(); }
    words(text, final) {
      if (this.active) this.onresult({ resultIndex: 0, results: [{ 0: { transcript: text, confidence: .9 }, isFinal: final }] });
    }
  }
  const module = { exports: {} };
  vm.runInNewContext(transformSync(source, { loader: 'ts', format: 'cjs' }).code, {
    module, exports: module.exports, window: { SpeechRecognition: Recognition },
    require: () => ({ neuralVoice: { usable: () => false } }), setTimeout, clearTimeout,
  });
  return frames.map(([first, tail], i) => {
    let heard = '';
    const service = new module.exports.WebSpeechService();
    const handle = service.listen(i ? 'hi-IN' : 'en-IN', {
      onInterim() {}, onEnd() {}, onError() {}, onFinal(text) { heard = text; },
    });
    recognizer.words(first, false);
    recognizer.stop(); // unsolicited end between clauses
    recognizer.words(tail, true);
    handle.stop();
    return { expected: first + ' ' + tail, heard, correct: heard === first + ' ' + tail };
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify({ before: boundaries(true), after: boundaries(false) }, null, 2));
