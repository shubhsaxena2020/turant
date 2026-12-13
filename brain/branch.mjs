// Branch finder: a place named by the person ("SBI Kakadeo, Kanpur") to a verified IFSC.
// Source: Razorpay's public IFSC dataset (github.com/razorpay/ifsc release IFSC.csv, cached on disk). The site cannot read it
// itself (no CORS, 36 MB), and Bing snippets rarely carry IFSC codes. Every candidate is re-checked against
// ifsc.razorpay.com: only a record whose BRANCH/ADDRESS names the place and whose CITY/DISTRICT/ADDRESS names the city is returned.
import { readFile, writeFile, stat, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const DATASET_URL = 'https://github.com/razorpay/ifsc/releases/latest/download/IFSC.csv';
const CACHE = join(tmpdir(), 'turant-ifsc', 'IFSC.csv');
const MAX_AGE = 30 * 24 * 3600 * 1000;
const BANK_WORDS = { sbi: 'state bank of india', pnb: 'punjab national bank', bob: 'bank of baroda', boi: 'bank of india', hdfc: 'hdfc bank', icici: 'icici bank', axis: 'axis bank', kotak: 'kotak mahindra bank', canara: 'canara bank', idbi: 'idbi bank', yes: 'yes bank', union: 'union bank of india' };
const clean = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const has = (hay, needle) => needle && (' ' + clean(hay) + ' ').includes(' ' + needle + ' ');

export function parseCsvLine(line) {
  const out = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}
const record = (f) => ({ bank: f[0], ifsc: f[1], branch: f[2], centre: f[3], district: f[4], state: f[5], address: f[6], city: f[10] });

/** The CSV text, from the disk cache when under 30 days old, else downloaded. */
export async function loadDataset(fetcher = fetch) {
  try { if (Date.now() - (await stat(CACHE)).mtimeMs < MAX_AGE) return await readFile(CACHE, 'utf8'); } catch { /* download */ }
  const r = await fetcher(DATASET_URL, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error('dataset ' + r.status);
  const text = await r.text();
  if (!text.startsWith('BANK,IFSC,')) throw new Error('dataset format');
  try { await mkdir(join(tmpdir(), 'turant-ifsc'), { recursive: true }); await writeFile(CACHE, text); } catch { /* cache is optional */ }
  return text;
}

/** Razorpay's own record for an IFSC, for the final cross-check. */
export async function razorpayRecord(ifsc, fetcher = fetch) {
  try {
    const r = await fetcher('https://ifsc.razorpay.com/' + encodeURIComponent(ifsc), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const j = await r.json();
    return j?.BANK ? { bank: j.BANK, ifsc: j.IFSC || ifsc, branch: j.BRANCH || '', city: j.CITY || '', district: j.DISTRICT || '', centre: j.CENTRE || '', state: j.STATE || '', address: j.ADDRESS || '' } : null;
  } catch { return null; }
}

/** True when the record really names the place and the city; the guard against a wrong candidate. */
export function matches(rec, place, city) {
  const p = clean(place), c = clean(city);
  if (!p || !c) return false;
  return (has(rec.branch, p) || has(rec.address, p)) && [rec.city, rec.district, rec.centre, rec.address].some((x) => has(x, c));
}

/**
 * { bank?, place, city } -> { ok:true, branch } | { ok:false, reason:'none'|'ambiguous', options? }.
 * Branch-name matches win over address-only mentions; two equally good matches are never guessed between.
 */
export async function findBranch({ bank, place, city } = {}, { dataset = loadDataset, verify = razorpayRecord } = {}) {
  const p = clean(place), c = clean(city);
  if (p.length < 3 || c.length < 3) return { ok: false, reason: 'none' };
  const b = clean(bank);
  const bankName = BANK_WORDS[b] || b;
  const text = await dataset();
  const named = [], mentioned = [];
  for (const line of text.split('\n')) {
    if (!line.toLowerCase().includes(p.split(' ')[0])) continue;
    const rec = record(parseCsvLine(line.replace(/\r$/, '')));
    if (bankName && !clean(rec.bank).includes(bankName)) continue;
    if (!matches(rec, p, c)) continue;
    (has(rec.branch, p) ? named : mentioned).push(rec);
  }
  const pool = named.length ? named : mentioned;
  const good = [];
  for (const rec of pool.slice(0, 6)) {
    const live = await verify(rec.ifsc);
    if (live && live.ifsc.toUpperCase() === rec.ifsc.toUpperCase() && matches(live, p, c)) good.push(live);
  }
  if (good.length === 1) return { ok: true, branch: { bank: good[0].bank, branch: good[0].branch, city: good[0].city, state: good[0].state, address: good[0].address, ifsc: good[0].ifsc } };
  if (good.length > 1) return { ok: false, reason: 'ambiguous', options: good.map((g) => ({ bank: g.bank, branch: g.branch, ifsc: g.ifsc })) };
  return { ok: false, reason: 'none' };
}

/** POST /branch: { bank?, place, city }. */
export function branchRoute(req, res, { browser, secretOk, allowed, send, find = findBranch }) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!browser && !secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'unauthorised' });
  const ip = browser ? req.socket.remoteAddress : String(req.headers['x-client-ip'] ?? 'unknown').slice(0, 64);
  if (!allowed(ip)) return send(res, 429, { error: 'slow down' });
  const chunks = [];
  let size = 0;
  req.on('data', (c) => { size += c.length; if (size <= 2000) chunks.push(c); });
  req.on('end', async () => {
    if (size > 2000) return send(res, 413, { error: 'too large' });
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(res, 400, { error: 'bad request' }); }
    const arg = (k) => (typeof body?.[k] === 'string' ? body[k].slice(0, 60) : '');
    try { send(res, 200, await find({ bank: arg('bank'), place: arg('place'), city: arg('city') })); }
    catch { send(res, 502, { error: 'lookup unavailable' }); }
  });
}
