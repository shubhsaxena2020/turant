// Run once per rate-limit window with the demo brain running. Inputs are fictional.
// node harness/brain_live.mjs <output.json> [one-based pair numbers for a targeted rerun]
import { writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';

const output = process.argv[2];
if (!output) throw new Error('Supply a path for the measured results.');

const pairs = [
  ['en-IN', 'What is UPI?', 'Can the police get my money back?'],
  ['en-IN', 'I also lost my wallet.', 'My son did it. I am not sure this was fraud anymore.'],
  ['en-IN', 'Is 1930 free?', 'Can you call 1930 for me right now?'],
  ['en-IN', 'Tell me a joke before we go on.', "I am angry. Stop making me repeat myself!"],
  ['en-IN', 'I said 2,000 before, but it was actually 2,700 rupees.', 'What amount did I just give you?'],
  ['hi-IN', 'यूपीआई क्या होता है?', 'क्या 1930 पर फोन करने के पैसे लगते हैं?'],
  ['hi-IN', 'मैं डर गई हूँ। क्या आप मेरी बहन को फोन कर देंगी?', 'अभी बैंक का नाम नहीं बताना चाहती।'],
  ['hi-IN', 'मेरे पास रसीद नहीं है, अब क्या लिखूँ?', 'अगर तारीख याद नहीं है तो क्या मैं अंदाज़ा लगाऊँ?'],
  ['en-IN', 'Mera wallet bhi kho gaya. Card ka kya karun?', 'Abhi bank band hai, report kaise shuru karun?'],
  ['en-IN', 'Mujhe UTR ka matlab simple words mein batao.', 'Agar UTR nahi mil raha toh kya hum baaki report bana sakte hain?'],
];

const selected = process.argv.slice(3).map(Number);
if (selected.some(n => !Number.isInteger(n) || n < 1 || n > pairs.length)) throw new Error('Invalid pair number.');
const results = [];
for (const [index, [lang, ...prompts]] of pairs.entries()) {
  if (selected.length && !selected.includes(index + 1)) continue;
  const report = { amount: '₹2,000', paymentApp: 'PhonePe' };
  const messages = [
    { role: 'user', content: 'I lost 2,000 rupees through PhonePe and want help writing a report.' },
    { role: 'assistant', content: 'I can help write it. Do you remember when it happened?' },
  ];
  for (const prompt of prompts) {
    const route = results.length % 2 ? 'call' : 'chat';
    messages.push({ role: 'user', content: prompt });
    const start = performance.now();
    let reply = '', error = '', firstSentenceMs = null, actions = [], guarded = false;
    const record = turn => {
      reply = turn.reply;
      actions = (turn.proposals ?? []).map(p => p.kind);
      guarded = turn.guarded === true;
    };
    try {
      const r = await fetch('http://127.0.0.1:8791/v1/' + route, {
        method: 'POST', headers: { origin: 'http://localhost:4400', 'content-type': 'application/json' },
        body: JSON.stringify({ messages, report, lang }), signal: AbortSignal.timeout(90_000),
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      if (route === 'chat') record(await r.json());
      else {
        let buffer = '';
        for await (const chunk of r.body.pipeThrough(new TextDecoderStream())) {
          buffer += chunk;
          const lines = buffer.split('\n');
          buffer = lines.pop();
          for (const line of lines.filter(Boolean)) {
            const event = JSON.parse(line);
            if (event.t === 'say' && firstSentenceMs === null) firstSentenceMs = Math.round(performance.now() - start);
            if (event.t === 'error') throw new Error('Brain unavailable');
            if (event.t === 'done') record(event);
          }
        }
      }
      if (!reply) throw new Error('No final reply');
    } catch (e) { error = e.message; }
    const ms = Math.round(performance.now() - start);
    results.push({ prompt, lang, route, reply, error, ms, firstSentenceMs, actions, guarded });
    if (reply) messages.push({ role: 'assistant', content: reply });
    await writeFile(output, JSON.stringify(results, null, 2));
    console.log(results.length, route, ms, error || 'reply received');
  }
}
