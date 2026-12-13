import { createHash } from 'node:crypto';
import { safe, webSearch } from './brain.mjs';
import { PROXY_PROVIDERS } from './search.mjs';
import sources from '../prototype/shared/trail-sources.json' with { type: 'json' };

const { registries, publishers } = sources;

// Registry endpoints from https://data.iana.org/rdap/dns.json, checked 2026-12-13.
// No request ever goes to the submitted host or an RDAP server supplied by a result.

const dnsName = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/;

export function readTrailRequest(body) {
  if (!body || body.action !== 'trail' || body.confirmPublicLookup !== true
      || Object.keys(body).some(k => !['action', 'confirmPublicLookup', 'phone', 'upi', 'domain'].includes(k))) return null;
  const checks = { phone: /^(?:\+91)?[6-9]\d{9}$/, upi: /^[a-z0-9][a-z0-9._-]{1,63}@[a-z][a-z0-9]{1,31}$/i, domain: dnsName };
  const input = {};
  for (const [key, check] of Object.entries(checks)) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'string' || !check.test(body[key])) return null;
    input[key] = body[key].toLowerCase();
  }
  return Object.keys(input).length ? input : null;
}

async function registration(host, now, request) {
  const labels = host.split('.');
  const tld = labels.at(-1);
  const registry = Object.hasOwn(registries, tld) && registries[tld];
  if (!registry) return { status: 'unsupported' };
  // An RDAP server can return a parent or a referral. Only an exact domain object is evidence.
  const size = tld === 'in' && /^(?:co|org|net|gen|firm|ind|gov|nic|ac|edu|res|bank|mil)$/.test(labels.at(-2)) ? 3 : 2;
  if (labels.length < size) return { status: 'unknown' };
  const domain = labels.slice(-size).join('.');
  const source = registry + 'domain/' + domain;
  try {
    const res = await request(source, { redirect: 'error', signal: AbortSignal.timeout(5000), headers: { accept: 'application/rdap+json' } });
    if (!res.ok) return { status: 'unknown', source };
    const data = await res.json();
    if (data.objectClassName !== 'domain' || data.ldhName?.toLowerCase() !== domain) return { status: 'unknown', source };
    const date = data.events?.find(e => e.eventAction === 'registration')?.eventDate;
    const age = Math.floor((now.getTime() - Date.parse(date)) / 86400000);
    if (!Number.isFinite(age) || age < 0) return { status: 'unknown', source };
    return { status: 'found', domain, date: new Date(date).toISOString().slice(0, 10), age, source };
  } catch { return { status: 'unknown', source }; }
}

// Only fixed publisher names cross the untrusted search boundary. Each reference fingerprints
// a distinct result page, without returning a title, URL, contact number or instruction.

export function reportMentions(kind, value, results) {
  const sources = new Map();
  const literal = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const identifier = kind === 'phone'
    ? '(?:\\+?91[ -]?)?' + value.replace(/^\+91/, '').split('').join('[ -]?')
    : literal;
  const exact = new RegExp('(?<![a-z0-9@._-])' + identifier + '(?![a-z0-9@_-]|\\.[a-z0-9])', 'i');
  // DuckDuckGo Lite can return a relative search redirect. Decode its result for source
  // attribution only; the investigator never opens the redirect or the destination.
  const rows = results.slice(0, 5).flatMap(row => {
    try {
      const url = new URL(row.url, 'https://lite.duckduckgo.com');
      const target = ['duckduckgo.com', 'lite.duckduckgo.com'].includes(url.hostname) && url.pathname === '/l/'
        ? url.searchParams.get('uddg') : url.href;
      return target ? [{ ...row, url: target }] : [];
    } catch { return []; }
  });
  for (const row of safe(rows)) {
    const url = new URL(row.url);
    const publisher = Object.keys(publishers).find(h => url.hostname === h || url.hostname.endsWith('.' + h));
    if (!publisher || !/^https?:$/.test(url.protocol) || url.username || url.password) continue;
    const evidence = [row.title, row.snippet].join(' ').slice(0, 800);
    const match = exact.exec(evidence);
    if (!match) continue;
    const near = evidence.slice(Math.max(0, match.index - 75), match.index + match[0].length + 75);
    if (!/\b(?:scam(?:mer)?|fraud(?:ulent)?|phishing)\b/i.test(near)
        || /\b(?:not|no|isn.t|unrelated|legitimate|false alarm|helpline|call us|contact us|report (?:fraud|it) (?:to|at))\b/i.test(near)) continue;
    const id = createHash('sha256').update(url.origin + url.pathname.replace(/\/$/, '')).digest('hex').slice(0, 12);
    sources.set(id, { publisher: publishers[publisher], id, kyc: /\bkyc\b/i.test(near) });
  }
  return { kind, status: results.length ? 'checked' : 'unavailable', sources: [...sources.values()] };
}

async function publicSearch(query) {
  const results = await webSearch(query);
  if (results.length) return results;
  const name = process.env.FIRECRAWL_API_KEY ? 'firecrawl' : process.env.JINA_API_KEY ? 'jina' : null;
  const provider = PROXY_PROVIDERS.find(([id]) => id === name);
  return provider ? await provider[1](query, AbortSignal.timeout(8000)) ?? [] : [];
}

export async function investigate(input, emit, { search = publicSearch, request = fetch, now = new Date() } = {}) {
  const checked = now.toISOString().slice(0, 10);
  let rdap;
  if (input.domain) {
    emit({ step: 'registration' });
    rdap = await registration(input.domain, now, request);
  }
  emit({ step: 'mentions' });
  const mentions = await Promise.all(Object.entries(input).map(async ([kind, value]) => {
    try { return reportMentions(kind, value, await search('"' + value + '" scam fraud')); }
    catch { return { kind, status: 'unavailable', sources: [] }; }
  }));
  emit({ step: 'done', result: { checked, ...(rdap && { rdap }), mentions } });
}

export async function trailRoute(req, res, { send, allowed, secretOk }) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'unauthorised' });
  if (!allowed(String(req.headers['x-client-ip'] ?? 'unknown').slice(0, 64))) return send(res, 429, { error: 'slow down' });
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2048) return send(res, 413, { error: 'too large' });
    chunks.push(chunk);
  }
  let input;
  try { input = readTrailRequest(JSON.parse(Buffer.concat(chunks).toString())); } catch { /* invalid JSON */ }
  if (!input) return send(res, 400, { error: 'invalid trail lookup' });
  res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' });
  try { await investigate(input, event => { if (!res.destroyed) res.write(JSON.stringify(event) + '\n'); }); }
  finally { res.end(); }
}
