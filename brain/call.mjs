// Turant's voice call (POST /call): the same brain as /chat, streamed. The model's reply is spoken sentence by
// sentence while it is still being written, tool starts are announced so the app can say "one moment", and the
// call has more tools (deep research, a bank's official helpline, Turant's own guide). /chat is unchanged.
//
// Events (one JSON object per line):
//   {t:'say', text}            a sentence to speak now (already guarded)
//   {t:'tool', name, said}     a slow tool started; said = this round already spoke something (else the app fills in)
//   {t:'card', title, text}    text to show on screen (1930 call script, next steps, family message)
//   {t:'done', reply, sources, notes, action?, guarded}
//
// Safety, in addition to brain.mjs:
// - every sentence is guarded before it is spoken (markup stripped, never a request for an OTP / PIN / password);
// - prepare_complaint only opens the check screen, where the person still checks the details.
import { LIMITS, SYSTEM_PROMPT, TOOLS, contextBlock, cleanNote, privateFree, searchBlock, unverifiedContact, CONTACT_REPLY, secretAsked, recoverLeakedCall, SAFE_SECRET_REPLY, EMPTY_REPLY, NOTED_REPLY } from './brain.mjs';
import { CALL_TOOLS, CALL_PROMPT, runCallTool, withTimeout } from './tools.mjs';
import { proposal, reviewActions } from './actions.mjs';
import { trailSummary } from './trailRouting.mjs';
import { languageInstruction } from './speechLanguages.mjs';
import { searchChain } from './search.mjs';
import { commsStatus } from './comms/status.mjs';
import { openingAdvice } from './openingAdvice.mjs';

export const ALL_CALL_TOOLS = [...TOOLS, ...CALL_TOOLS];
const NAMES = ALL_CALL_TOOLS.map((t) => t.function.name);
const SLOW = new Set(['web_search', 'deep_research', 'bank_helpline']);
const ACTIONS = new Set(['propose_action', 'note_report', 'prepare_complaint']);

const TAG = /<\/?[a-z_][\w:.-]*(?:\s[^<>]*)?\/?>/gi;

/** One sentence made safe to speak: no markdown, no markup. '' if nothing speakable is left. */
export function cleanSentence(s) {
  return String(s ?? '')
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/^\s*\d{1,2}[.)]\s+(?=\D)/gm, '')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1')
    .replace(TAG, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits streamed text into sentences. A sentence ends at . ? ! । followed by a space or newline (not inside "1.5" or
 * "cybercrime.gov.in"), or at a blank line. Text after a '<' is held back until the round ends (it may be a tool call
 * written out as text, which must never be spoken).
 */
export class Sentences {
  constructor() {
    this.buf = '';
    this.held = false;
  }
  /** Add streamed text; returns the complete sentences now ready. */
  push(delta) {
    this.buf += delta;
    if (this.held || this.buf.includes('<')) {
      this.held = true;
      return [];
    }
    const out = [];
    const re = /[.?!।]["')]?\s+|\n\s*\n/g;
    let start = 0;
    for (let m; (m = re.exec(this.buf)); ) {
      const end = m.index + m[0].length;
      const s = this.buf.slice(start, end).trim();
      // very short pieces ("Mr.", "1.") wait and join the next sentence
      if (s.length >= 12 || /[?!।]/.test(m[0])) {
        out.push(s);
        start = end;
      }
    }
    this.buf = this.buf.slice(start);
    return out;
  }
  /** End of the round: whatever is left (may contain held-back markup). */
  rest() {
    const r = this.buf;
    this.buf = '';
    this.held = false;
    return r;
  }
}

/**
 * One streamed call turn. llmStream(messages, tools, onText) resolves to the full OpenAI-style message.
 * emit(event) receives the events above. deps: { search, research deps } for tests.
 */
export async function converseCall({ messages, lang, langs, report, mission }, llmStream, emit, deps = {}) {
  const search = deps.search ?? searchChain;
  const convo = [{ role: 'system', content: SYSTEM_PROMPT + '\n\n' + CALL_PROMPT + '\n\n' + contextBlock(lang, report, mission) + languageInstruction(langs) }, ...messages];
  const spoken = [];
  const sources = [];
  const notes = [];
  const actions = [];
  let action;
  let guarded = false;
  let leakRetried = false;
  const used = [];
  // the person's own words on this call: a bank's number is only looked up for a bank they actually named
  const personSaid = messages.filter((m) => m.role === 'user').map((m) => String(m.content ?? '')).join(' | ');

  const say = (s) => {
    if (guarded) return;
    const text = cleanSentence(s);
    if (!text) return;
    const replacement = secretAsked(text) ? SAFE_SECRET_REPLY : unverifiedContact(text) ? CONTACT_REPLY : null;
    if (replacement) {
      guarded = true;
      spoken.push(replacement);
      emit({ t: 'say', text: replacement });
      return;
    }
    spoken.push(text);
    emit({ t: 'say', text });
  };
  const finish = () => {
    if (!spoken.length) say(EMPTY_REPLY);
    emit({ t: 'done', reply: spoken.join(' ').slice(0, 1500), tools: used, sources: sources.slice(0, 4), notes: guarded ? [] : notes, ...(!guarded && reviewActions(actions, messages, notes, action)), ...(action && !guarded ? { action } : {}), guarded });
  };
  const args = (c) => {
    try {
      return JSON.parse(c.function.arguments || '{}') ?? {};
    } catch {
      return {};
    }
  };

  const opening = openingAdvice({ messages, lang, report, mission });
  if (opening) {
    say(opening);
    convo[0].content += '\nThe app already has this first sentence for the caller: ' + opening + ' Continue without repeating it, using the normal tools.';
  }
  const openingCount = spoken.length;
  for (let round = 0; round <= LIMITS.toolRounds; round++) {
    const sent = new Sentences();
    const before = spoken.length;
    const msg = await llmStream(convo, round < LIMITS.toolRounds ? ALL_CALL_TOOLS : undefined, (delta) => {
      for (const s of sent.push(delta)) say(s);
    });
    if (guarded) return finish();
    const calls = (msg.tool_calls ?? []).filter((c) => NAMES.includes(c?.function?.name)).slice(0, 4);
    const rest = sent.rest();
    if (!calls.length) {
      const rec = recoverLeakedCall(rest);
      for (const n of rec.notes) if (notes.length < LIMITS.notes) notes.push(n);
      for (const s of rec.text.split(/(?<=[.?!।])\s+/)) say(s);
      if (spoken.length > openingCount) return finish();
      if (leakRetried) {
        say(notes.length ? NOTED_REPLY : EMPTY_REPLY);
        return finish();
      }
      leakRetried = true; // nothing speakable: ask the model once more
      continue;
    }
    // text before a tool call: speak it now (it is the "one moment" the person hears while the tool runs)
    for (const s of recoverLeakedCall(rest).text.split(/(?<=[.?!।])\s+/)) say(s);
    convo.push({ role: 'assistant', content: msg.content ?? '', tool_calls: calls });
    const saidThisRound = spoken.length > before;
    let needAnswer = false;
    for (const c of calls) {
      const name = c.function.name;
      const a = args(c);
      used.push(name);
      if (ACTIONS.has(name)) {
        if (name === 'propose_action') {
          const offer = proposal(a, messages, mission);
          if (offer) actions.push(offer);
          convo.push({ role: 'tool', tool_call_id: c.id, content: offer ? 'A review card is ready; the user must tap it to continue.' : 'Unknown action.' });
        } else if (name === 'note_report') {
          const facts = cleanNote(a.facts);
          if (facts && a.bank) actions.push(proposal({ kind: 'fill_report', bank: a.bank }, messages));
          if (facts && notes.length < LIMITS.notes) notes.push(facts);
          convo.push({ role: 'tool', tool_call_id: c.id, content: 'Proposed for review and confirmation.' });
        } else {
          action = 'prepare';
          convo.push({ role: 'tool', tool_call_id: c.id, content: 'A complaint draft card is offered for review. Tell them in a few words.' });
        }
        continue;
      }
      // The guide has already provided its on-screen card. A substantive spoken answer can end there.
      if (name !== 'turant_guide') needAnswer = true;
      if (SLOW.has(name)) emit({ t: 'tool', name, said: saidThisRound });
      let out;
      if (name === 'money_trail') {
        if (mission) actions.push({ kind: 'mission', intent: 'money_trail' });
        out = { content: trailSummary(mission?.trailHandle ?? report.suspectUpi?.split('@')[1]?.toLowerCase()) };
      } else if (name === 'communications_status') {
        out = { content: commsStatus(mission) };
        if (mission) actions.push({ kind: 'mission', intent: 'communications' });
      } else if (name === 'web_search') {
        const query = privateFree(String(a.query ?? ''), report);
        const res = await withTimeout(search(query), 12000).catch(() => ({ results: [], canned: null }));
        for (const r of res.results.slice(0, 2)) if (!sources.some((x) => x.url === r.url)) sources.push({ title: r.title.slice(0, 90), url: r.url });
        out = { content: res.results.length ? searchBlock(query, res.results) : res.canned ?? searchBlock(query, []) };
      } else if (name === 'bank_helpline') {
        out = { content: "Do NOT give any number for the bank. Direct the caller to the bank's official app or the number printed on their card. The national reporting contacts are 1930 and cybercrime.gov.in." };
      } else {
        out = await runCallTool(name, a, report, { search: async (q) => (await search(q)).results, said: personSaid, ...(deps.read ? { read: deps.read } : {}) });
      }
      for (const s of out.sources ?? []) if (!sources.some((x) => x.url === s.url)) sources.push(s);
      if (out.card) {
        if (name === 'turant_guide' && a.topic === 'call_script') actions.push({ kind: 'call_1930' });
        if (name === 'turant_guide' && a.topic === 'family_message') actions.push({ kind: 'share_family' });
        emit({ t: 'card', ...out.card });
      }
      convo.push({ role: 'tool', tool_call_id: c.id, content: out.content });
    }
    // only bookkeeping tools and the reply is already spoken: no second model round (keeps the call quick)
    if (!needAnswer && spoken.length > before) return finish();
  }
  if (spoken.length === openingCount) say('Sorry, I could not finish looking that up. Please ask me again.');
  return finish();
}

/** The model behind 9Router, streamed (OpenAI-compatible server-sent events). Resolves to the full message. */
export function routerStream({ baseUrl, apiKey, model }) {
  return async (messages, tools, onText) => {
    const call = () =>
      fetch(baseUrl.replace(/\/$/, '') + '/chat/completions', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, stream: true, max_tokens: 1200, temperature: 0.4, messages, ...(tools ? { tools } : {}) }),
        signal: AbortSignal.timeout(45000),
      });
    let r = await call();
    if (r.status === 429 || r.status === 503) {
      await new Promise((ok) => setTimeout(ok, 1500));
      r = await call();
    }
    if (!r.ok || !r.body) throw new Error(`llm ${r.status}`);
    let content = '';
    const calls = [];
    let buf = '';
    const dec = new TextDecoder();
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;
        let j;
        try {
          j = JSON.parse(data);
        } catch {
          continue;
        }
        const d = j?.choices?.[0]?.delta;
        if (!d) continue;
        if (typeof d.content === 'string' && d.content) {
          content += d.content;
          onText(d.content);
        }
        for (const tc of d.tool_calls ?? []) {
          const k = tc.index ?? 0;
          calls[k] ??= { id: '', type: 'function', function: { name: '', arguments: '' } };
          if (tc.id) calls[k].id = tc.id;
          if (tc.function?.name) calls[k].function.name += tc.function.name;
          if (tc.function?.arguments) calls[k].function.arguments += tc.function.arguments;
        }
      }
    }
    const tool_calls = calls.filter(Boolean);
    if (!content && !tool_calls.length) throw new Error('llm empty');
    return { content, ...(tool_calls.length ? { tool_calls } : {}) };
  };
}
