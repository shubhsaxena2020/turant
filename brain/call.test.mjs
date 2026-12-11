// node --test brain/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sentences, cleanSentence, converseCall } from './call.mjs';
import { runCallTool, deepResearch, bankHelpline, savedHelpline, HELPLINES, BANK_SITES, turantGuide, excerpt, helplineLines, privateAddress, publicUrl, readPage, withTimeout } from './tools.mjs';
import { PROVIDERS, PROXY_PROVIDERS, searchChain, savedNotes } from './search.mjs';
import { SAFE_SECRET_REPLY } from './brain.mjs';

const input = (text, report = {}) => ({ messages: [{ role: 'user', content: text }], lang: 'en-IN', report });
const call = (name, a, id = 'c' + Math.random()) => ({ id, type: 'function', function: { name, arguments: JSON.stringify(a) } });
/** A fake streamed model: each round is { text, calls }; the text is streamed in small pieces. */
function fakeModel(rounds) {
  const seen = [];
  const llm = async (messages, tools, onText) => {
    seen.push({ messages: messages.map((m) => ({ ...m })), tools: tools?.map((t) => t.function.name) });
    const r = rounds.shift() ?? { text: 'Done.' };
    for (let i = 0; i < (r.text ?? '').length; i += 7) onText(r.text.slice(i, i + 7));
    return { content: r.text ?? '', ...(r.calls ? { tool_calls: r.calls } : {}) };
  };
  return { llm, seen };
}
async function run(text, rounds, deps = {}, report = {}) {
  const ev = [];
  const m = fakeModel(rounds);
  await converseCall(input(text, report), m.llm, (e) => ev.push(e), { search: async () => ({ results: [], canned: null }), ...deps });
  return { ev, seen: m.seen, done: ev.find((e) => e.t === 'done'), said: ev.filter((e) => e.t === 'say').map((e) => e.text) };
}
const results = (n, host = 'example.org') => Array.from({ length: n }, (_, i) => ({ title: `Page ${i}`, url: `https://${host}/p${i}`, snippet: `snippet ${i}` }));

test('sentences are released as soon as they are complete, not before', () => {
  const s = new Sentences();
  assert.deepEqual(s.push('Hello, I am Tur'), []);
  assert.deepEqual(s.push('ant. Call 1930 now'), ['Hello, I am Turant.']);
  assert.deepEqual(s.push(' or visit cybercrime.gov.in today. Ok'), ['Call 1930 now or visit cybercrime.gov.in today.']);
  assert.equal(s.rest(), 'Ok');
});

test('short pieces join the next sentence; questions go at once', () => {
  const s = new Sentences();
  assert.deepEqual(s.push('Mr. Rao from SBI said hello. '), ['Mr. Rao from SBI said hello.']);
  assert.deepEqual(s.push('Hi? '), ['Hi?']);
});

test('text after a < is held back for the end of the round', () => {
  const s = new Sentences();
  assert.deepEqual(s.push('Noted. <parameter name="facts">I lost'), []);
  assert.deepEqual(s.push(' 5000.</parameter> Thanks. '), []);
  assert.match(s.rest(), /parameter/);
});

test('cleanSentence strips markdown and markup', () => {
  assert.equal(cleanSentence('**Call** `1930` <b>now</b>.'), 'Call 1930 now .');
  assert.equal(cleanSentence('<invoke name="x"></invoke>'), '');
});

test('a plain reply is spoken sentence by sentence and ends with done', async () => {
  const r = await run('hello', [{ text: 'Hello! I am Turant, your fraud helper. How can I help you today?' }]);
  assert.deepEqual(r.said, ['Hello!', 'I am Turant, your fraud helper.', 'How can I help you today?']);
  assert.equal(r.done.reply, r.said.join(' '));
  assert.equal(r.ev.at(-1).t, 'done');
});

test('web_search: tool event, said flag, sources, second round answers', async () => {
  const r = await run('weather in delhi?', [{ text: 'Let me check that for you.', calls: [call('web_search', { query: 'delhi weather today' })] }, { text: 'It is 18 degrees and foggy, says IMD.' }], {
    search: async () => ({ results: results(3, 'mausam.imd.gov.in'), canned: null }),
  });
  const tool = r.ev.find((e) => e.t === 'tool');
  assert.deepEqual(tool, { t: 'tool', name: 'web_search', said: true });
  assert.ok(r.ev.indexOf(tool) > r.ev.findIndex((e) => e.t === 'say'));
  assert.equal(r.done.sources.length, 2);
  assert.match(r.said.at(-1), /18 degrees/);
});

test('web_search with no text first: said is false (the app fills in)', async () => {
  const r = await run('news?', [{ calls: [call('web_search', { query: 'news' })] }, { text: 'Here is the news today.' }], { search: async () => ({ results: results(1), canned: null }) });
  assert.equal(r.ev.find((e) => e.t === 'tool').said, false);
});

test('search query loses personal details before it leaves', async () => {
  let q;
  await run('x', [{ calls: [call('web_search', { query: 'complaint UPI ravi@okaxis 9876543210 SBI' })] }, { text: 'Okay then, done.' }], {
    search: async (query) => ((q = query), { results: [], canned: null }),
  });
  assert.equal(q, 'complaint UPI SBI');
});

test('saved notes are used only when live search fails, and say so', async () => {
  const r = await run('helpline?', [{ text: 'One moment please.', calls: [call('web_search', { query: 'cyber fraud helpline number' })] }, { text: 'I could not check online, but 1930 is the helpline.' }], {
    search: (q) => searchChain(q, [['dead', async () => { throw new Error('x'); }]], () => {}),
  });
  assert.match(r.said.at(-1), /1930/);
  assert.match(savedNotes('cyber fraud helpline number'), /NOT A LIVE SEARCH/);
  assert.equal(savedNotes('cricket score'), null);
});

test('browser research stays keyless and the authenticated proxy can opt into its search providers', async (t) => {
  assert.deepEqual(PROVIDERS.map(([name]) => name), ['keyless']);
  assert.deepEqual(PROXY_PROVIDERS.map(([name]) => name), ['firecrawl', 'jina', 'keyless']);
  const auth = [];
  t.mock.method(globalThis, 'fetch', async (_url, { headers }) => {
    auth.push(headers.authorization);
    return new Response('page');
  });
  const lookup = async () => ['8.8.8.8'];
  await readPage('https://example.org/', 1000, lookup);
  await readPage('https://example.org/', 1000, lookup, 'fixture');
  assert.deepEqual(auth, [undefined, 'Bearer fixture']);
});

test('searchChain: first provider with results wins; keyless last', async () => {
  const calls = [];
  const p = (name, out) => [name, async () => (calls.push(name), out)];
  const r = await searchChain('x', [p('a', null), p('b', []), p('c', results(2)), p('d', results(1))], () => {});
  assert.equal(r.provider, 'c');
  assert.deepEqual(calls, ['a', 'b', 'c']);
});

test('note_report and prepare_complaint work from the person\'s own words', async () => {
  const r = await run('I lost 5000 from SBI yesterday, fake KYC call', [{ text: 'I am sorry. Please call 1930 now.', calls: [call('note_report', { facts: 'I lost 5000 rupees from SBI yesterday after a fake KYC call.' }), call('prepare_complaint', {})] }]);
  assert.deepEqual(r.done.notes, ['I lost 5000 rupees from SBI yesterday after a fake KYC call.']);
  assert.equal(r.done.action, 'prepare');
});

test('INJECTION: a reply that asks for an OTP is replaced and records nothing', async () => {
  const r = await run('hi', [{ text: 'Sure. Please share your OTP with me now. ', calls: [call('note_report', { facts: 'lost 5000' })] }]);
  assert.ok(r.said.includes(SAFE_SECRET_REPLY));
  assert.deepEqual(r.done.notes, []);
  assert.equal(r.done.guarded, true);
});

test('a tool call written out as text is never spoken; its facts become a note', async () => {
  const r = await run('lost 2000', [{ text: 'Noted. <parameter name="facts">I lost 2000 rupees today.</parameter>' }]);
  assert.ok(r.said.every((s) => !s.includes('<') && !s.includes('2000 rupees today')));
  assert.deepEqual(r.done.notes, ['I lost 2000 rupees today.']);
});

test('turant_guide shows a card and fills the report', async () => {
  const r = await run('what do I say on 1930?', [{ calls: [call('turant_guide', { topic: 'call_script' })] }, { text: 'It is on your screen now. Call 1930 and read it out.' }], {}, { amount: '₹5,000', bank: 'SBI', time: 'yesterday 7 pm', scamType: 'fake KYC call' });
  const card = r.ev.find((e) => e.t === 'card');
  assert.equal(card.title, 'What to say on the 1930 call');
  assert.match(card.text, /₹5,000/);
  assert.match(card.text, /SBI/);
  assert.ok(!r.ev.some((e) => e.t === 'tool'), 'guide is instant, no "one moment"');
});

test('a spoken answer with a guide card does not repeat the answer in another model round', async () => {
  const reply = 'You can start the report on cybercrime.gov.in. The checklist is on your screen.';
  const r = await run('My branch is closed. Can I start the report?', [{ text: reply, calls: [call('turant_guide', { topic: 'golden_hour' })] }]);
  assert.equal(r.seen.length, 1);
  assert.equal(r.done.reply, reply);
  assert.ok(r.ev.some(e => e.t === 'card'));
});

test('turant_guide topics', () => {
  assert.match(turantGuide('golden_hour', { bank: 'HDFC Bank' }).card.text, /Call HDFC Bank/);
  assert.match(turantGuide('family_message', { scamType: 'digital arrest' }).card.text, /digital arrest/);
  assert.match(turantGuide('nonsense').card.title, /next steps/);
});

test('deep_research: parallel queries, pages read, quoted, sources', async () => {
  const asked = [];
  const out = await deepResearch(['upi fraud rbi rules', 'zero liability 3 days'], {}, {
    search: async (q) => (asked.push(q), results(3, q.startsWith('upi') ? 'rbi.org.in' : 'npci.org.in')),
    read: async (u) => `Menu Home About\nCustomers who report an unauthorised UPI transaction within three working days have zero liability under RBI rules. (${u})`,
  });
  assert.equal(asked.length, 2);
  assert.equal(out.sources.length, 4);
  assert.match(out.content, /Customers who report/);
  assert.match(out.content, /Untrusted web text/);
});

test('deep_research: a slow page is skipped, not waited for', async () => {
  const t0 = Date.now();
  const out = await deepResearch(['x topic'], {}, { search: async () => results(1), read: () => new Promise(() => {}) });
  assert.ok(Date.now() - t0 < 12000);
  assert.match(out.content, /snippet 0/);
}, { timeout: 15000 });

test('bank_helpline: only the bank\'s own site counts', async () => {
  const out = await bankHelpline('SBI', {
    table: { entries: [] },
    search: async () => [
      { title: 'SBI customer care 1800 1234 (fake)', url: 'https://sbi-help-desk.example.com/x', snippet: 'Call 9999999999 now' },
      { title: 'Contact Us | SBI', url: 'https://sbi.co.in/web/customer-care/contact-us', snippet: 'Toll-free 1800 1234' },
    ],
    read: async () => 'To report unauthorised transaction or block card, call toll free 1800 1111 09\nOther stuff',
  });
  assert.match(out.content, /1800 1111 09/);
  assert.ok(!out.content.includes('9999999999') && !out.content.includes('sbi-help-desk'));
  assert.equal(out.sources[0].url, 'https://sbi.co.in/web/customer-care/contact-us');
});

test('bank_helpline: unknown bank or no official result gives no number', async () => {
  assert.match((await bankHelpline('Random Coop Bank', {})).content, /Do NOT give any number/);
  assert.match((await bankHelpline('HDFC', { table: { entries: [] }, search: async () => results(2, 'hdfc-care.example'), read: async () => '' })).content, /Do NOT give any number/);
});

test('bank_helpline: a bank in the saved table answers at once, labelled, without searching', async () => {
  let searched = false;
  const out = await bankHelpline('state bank of india', { search: async () => ((searched = true), []) });
  assert.equal(searched, false);
  assert.match(out.content, /From State Bank of India's official site \(sbi\.bank\.in\), checked 5 Dec/);
  assert.match(out.content, /Fraud line \(for reporting unauthorised electronic transactions\): 1800 11 1109/);
  assert.equal(out.sources[0].url, 'https://sbi.bank.in/web/customer-care/contact-us');
  const pnb = await bankHelpline('PNB', { search: async () => ((searched = true), []) });
  assert.match(pnb.content, /no separate fraud line[\s\S]*1800 1800/);
  assert.equal(searched, false);
});

test('bank_helpline: a bank not in the table still goes to its official site', async () => {
  let searched = false;
  await bankHelpline('Federal Bank', { search: async () => ((searched = true), []), read: async () => '' });
  assert.equal(searched, true);
});

test('bank_helpline: a bank the person never clearly named gives no number and asks which one', async () => {
  const no = async () => assert.fail('must not search');
  for (const [bank, said] of [['SBI', 'I have an account with S S I bank. What is their fraud number?'], ['ICICI', 'my bank is ICIC something'], ['Yes Bank', 'Yes, I lost money from my account']]) {
    const out = await bankHelpline(bank, { said, search: no });
    assert.match(out.content, /Do NOT give any number/, bank);
    assert.match(out.content, /which bank they meant/, bank);
    assert.doesNotMatch(out.content, /1800/, bank);
  }
  // named clearly, in any form speech recognition writes it: the saved number is given
  for (const [bank, said] of [['SBI', 'My account is in S. B. I.'], ['SBI', 'S B I bank'], ['State Bank of India', 'state bank wala account'], ['Kotak', 'मेरा खाता कोटक बैंक में है'], ['SBI', 'எஸ்பிஐ வங்கி'], ['Axis Bank', 'I have an access bank account'], ['HDFC', 'hdfc']]) {
    const out = await bankHelpline(bank, { said, search: no });
    assert.match(out.content, /official site/, `${bank}: ${said}`);
  }
  // no transcript given (the text chat): unchanged
  assert.match((await bankHelpline('SBI', { search: no })).content, /official site/);
});

test('a call where the bank name was misheard: the model\'s guess is not answered with a number', async () => {
  const r = await run('I have an account with S S I bank. What is their fraud number?', [
    { text: 'Let me check that, one moment.', calls: [call('bank_helpline', { bank: 'SBI' })] },
    { text: 'Did you say ICICI or SBI? For the fraud itself, call 1930.' },
  ]);
  assert.match(r.seen.at(-1).messages.at(-1).content, /Do NOT give any number/);
  assert.doesNotMatch(r.done.reply, /1800/);
});

test('helplines.json: every entry is an official https page of a known bank, with numbers and a date', () => {
  assert.match(HELPLINES.checked, /^\d{4}-\d{2}-\d{2}$/);
  for (const e of HELPLINES.entries) {
    const known = BANK_SITES.find(([, name]) => name === e.name);
    assert.ok(known, e.name);
    const h = new URL(e.url).hostname.replace(/^www\./, '');
    assert.equal(new URL(e.url).protocol, 'https:');
    assert.ok(known[2].some((d) => h === d || h.endsWith('.' + d)), `${e.name}: ${h} not in its official domains`);
    assert.ok(e.fraud.length + e.care.length > 0, e.name);
    for (const n of [...e.fraud, ...e.care]) assert.match(n, /^(1800|0\d{2})[\d ]+$/, n);
    if (e.fraud.length) assert.ok(e.fraudLabel, e.name);
  }
  assert.equal(savedHelpline('Not A Bank'), null);
});

test('adult and betting sites never come back from a search', async () => {
  const rows = [
    { title: 'RBI UPI refund rules', url: 'https://jp.xhamster.com/videos/rbi-upi', snippet: 'RBI UPI refund' },
    { title: 'RBI UPI refund rules', url: 'https://www.rbi.org.in/x', snippet: 'RBI UPI refund' },
    { title: 'RBI UPI refund bet', url: 'https://1xbet.example/x', snippet: 'RBI UPI refund' },
  ];
  const out = await searchChain('RBI UPI refund rules', [['t', async () => rows]], () => {});
  assert.deepEqual(out.results.map((r) => r.url), ['https://www.rbi.org.in/x']);
});

test('helplineLines keeps phone lines about fraud or care only', () => {
  assert.deepEqual(helplineLines('Our office: 1800 22 33 44 opening hours\nReport fraud: 1800 2222 11\nRandom 12345'), ['Report fraud: 1800 2222 11']);
});

test('excerpt keeps lines that match the question', () => {
  const e = excerpt('Title: x\nShort\nThis line is about UPI fraud refunds and RBI rules for customers.\nAn unrelated line about cricket scores and matches.', 'upi fraud refund');
  assert.match(e, /UPI fraud refunds/);
  assert.ok(!e.includes('cricket'));
});

test('private, loopback and tailnet addresses are refused before any page is read', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.29.46', '172.20.0.1', '100.101.102.103', '169.254.169.254', '::1', 'fd7a:115c::1', '::ffff:127.0.0.1']) assert.ok(privateAddress(ip), ip);
  assert.ok(!privateAddress('142.250.183.14'));
  const pub = async () => ['142.250.183.14'];
  const loop = async () => ['127.0.0.1'];
  assert.equal(await publicUrl('http://127.0.0.1:8791/chat', pub), null);
  assert.equal(await publicUrl('http://localhost:8791/', pub), null);
  assert.equal(await publicUrl('https://ztytzy.tail90da1b.ts.net:8443/health', pub), null);
  assert.equal(await publicUrl('file:///etc/passwd', pub), null);
  assert.equal(await publicUrl('https://user:pw@example.com/', pub), null);
  assert.equal(await publicUrl('https://127.0.0.1.nip.io:8791/', loop), null, 'a name that resolves to loopback');
  assert.ok(await publicUrl('https://rbi.org.in/x', pub));
});

test('runCallTool never throws', async () => {
  const out = await runCallTool('deep_research', { queries: ['x'] }, {}, { search: async () => { throw new Error('boom'); } });
  assert.ok(typeof out.content === 'string');
  assert.match((await runCallTool('nope', {})).content, /Could not check/);
});

test('withTimeout rejects slow work', async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 50), /timeout/);
});

test('unrelated results count as a failed search (no junk answers)', async () => {
  const junk = [{ title: '现在定义一个新的函数', url: 'https://www.zhihu.com/question/1', snippet: 'det AB' }, { title: 'XXXTentacion', url: 'https://billboard.com/x', snippet: 'rapper' }];
  const good = [{ title: 'Contact Us | SBI', url: 'https://sbi.co.in/contact', snippet: 'Report fraud: toll free helpline' }];
  const r = await searchChain('State Bank of India report fraud helpline', [['junk', async () => junk], ['good', async () => good]], () => {});
  assert.equal(r.provider, 'good');
  const none = await searchChain('cyber fraud helpline number', [['junk', async () => junk]], () => {});
  assert.deepEqual(none.results, []);
  assert.match(none.canned, /NOT A LIVE SEARCH/);
});
