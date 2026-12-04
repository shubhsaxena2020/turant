// Web search for the voice call, as a chain of providers behind one function. A provider with an API key in the
// brain's environment goes first (FIRECRAWL_API_KEY, JINA_API_KEY: adding one is env-only, no code change); the
// keyless DuckDuckGo / Bing path from brain.mjs is always last.
//
// If every live provider fails, the caller gets Turant's SAVED NOTES for the topic (a few fixed, official facts),
// clearly labelled as not live: the model is told to say it could not reach the web, and the brain log says CANNED.
import { webSearch } from './brain.mjs';

const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

async function firecrawl(query, signal) {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return null;
  const r = await fetch('https://api.firecrawl.dev/v1/search', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, limit: 5, country: 'in' }),
    signal,
  });
  if (!r.ok) throw new Error('firecrawl ' + r.status);
  const j = await r.json();
  const rows = Array.isArray(j?.data) ? j.data : (j?.data?.web ?? []);
  return rows.map((x) => ({ title: clip(x.title, 160), url: String(x.url ?? ''), snippet: clip(x.description ?? x.snippet ?? '', 300) })).filter((x) => /^https?:/.test(x.url));
}

async function jina(query, signal) {
  const key = process.env.JINA_API_KEY;
  if (!key) return null;
  const r = await fetch('https://s.jina.ai/?q=' + encodeURIComponent(query), { headers: { authorization: `Bearer ${key}`, accept: 'application/json', 'x-respond-with': 'no-content' }, signal });
  if (!r.ok) throw new Error('jina ' + r.status);
  const j = await r.json();
  return (j?.data ?? []).slice(0, 5).map((x) => ({ title: clip(x.title, 160), url: String(x.url ?? ''), snippet: clip(x.description ?? x.content ?? '', 300) })).filter((x) => /^https?:/.test(x.url));
}

const keyless = (query) => webSearch(query);

export const PROVIDERS = [
  ['firecrawl', firecrawl],
  ['jina', jina],
  ['keyless', keyless],
];

/** Fixed facts from official sources, for when the web cannot be reached. Never presented as a live search. */
export const SAVED_NOTES = [
  [/1930|helpline|cyber ?crime|report|complain|fraud number/i, 'The national cyber fraud helpline is 1930, and complaints can be filed at cybercrime.gov.in (Ministry of Home Affairs, I4C).'],
  [/rbi|liabilit|refund|unauthori[sz]ed|bank.*(rule|days)|zero/i, "RBI's 2017 rules on unauthorised electronic transactions: if the customer reports a third-party fraud within 3 working days, their liability is zero; reported in 4 to 7 working days, it is limited; the bank should credit the amount (shadow reversal) within 10 working days of the report."],
  [/digital arrest|police.*(video|call)|cbi|customs|ed\b/i, 'There is no such thing as a "digital arrest": police, CBI, customs or ED never arrest anyone over a video call or ask for money to settle a case (government advisories, PIB Fact Check).'],
  [/chakshu|sanchar|suspicious (call|number|sms)|spam call/i, 'Suspected fraud calls, SMS and WhatsApp messages can be reported on the Chakshu facility of the Sanchar Saathi portal (sancharsaathi.gov.in) of the Department of Telecommunications.'],
  [/otp|pin|kyc|screen ?shar|anydesk|teamviewer/i, 'Banks and RBI never ask for an OTP, PIN, CVV or password, and never ask a customer to install a screen-sharing app such as AnyDesk or TeamViewer.'],
];

export function savedNotes(query) {
  const hits = SAVED_NOTES.filter(([re]) => re.test(query)).map(([, t]) => t);
  if (!hits.length) return null;
  return `<saved_notes query="${String(query).replace(/[<>"]/g, '')}">\nNOT A LIVE SEARCH: the web could not be reached just now. These are Turant's saved notes from official sources. Say first that you could not check online right now, then use them.\n${hits.join('\n')}\n</saved_notes>`;
}

const STOP = new Set('the a an of to in on for and or is are was what how why when which who with from about does do can my your this that these those me you it its be by at as latest today news india indian please tell'.split(' '));

/**
 * Results that have something to do with the question: at least half of its key words (at least one) appear in the
 * title, snippet or address. Keyless engines sometimes answer a bot with unrelated pages (Bing returned Chinese forum
 * posts for "SBI fraud helpline"); those must count as a failed search, not reach the model as an answer.
 */
export function relevant(results, query) {
  const words = [...new Set(String(query).toLowerCase().match(/[a-z0-9]{3,}|[ऀ-෿]{2,}/g) ?? [])].filter((w) => !STOP.has(w));
  if (!words.length) return results;
  const need = Math.max(1, Math.ceil(words.length / 2));
  return results.filter((r) => {
    const hay = `${r.title} ${r.snippet} ${r.url}`.toLowerCase();
    return words.filter((w) => hay.includes(w)).length >= need;
  });
}

/** Adult, gambling and betting sites: never shown or read, whatever their text says (5 Dec: keyless search returned xhamster pages for an RBI question, and they were listed as sources). */
export const UNSAFE_HOST = /porn|xhamster|xvideos|xnxx|redtube|youporn|spankbang|onlyfans|(?<![a-z])sex|xxx|escort|casino|1xbet|betway|bet365|satta|matka|rummy|teenpatti/i;

export function safe(results) {
  return results.filter((r) => {
    try {
      return !UNSAFE_HOST.test(new URL(r.url).hostname);
    } catch {
      return false;
    }
  });
}

/** { results, provider, canned }: relevant results from the first provider that has some; canned only when all failed. */
export async function searchChain(query, providers = PROVIDERS, log = console.log) {
  const q = clip(query, 200);
  if (!q) return { results: [], provider: null, canned: null };
  for (const [name, fn] of providers) {
    try {
      const res = relevant(safe((await fn(q, AbortSignal.timeout(8000))) ?? []), q);
      if (res.length) return { results: res.slice(0, 5), provider: name, canned: null };
    } catch {
      /* next provider */
    }
  }
  const canned = savedNotes(q);
  log(new Date().toISOString(), canned ? 'CANNED saved notes used (all live search providers failed)' : 'search failed, no saved notes', JSON.stringify(q.slice(0, 60)));
  return { results: [], provider: null, canned };
}
