import { brainFetch, brainResolver } from './brainResolver';

/** Branch details the person tells Turant, the IFSC lookup, and the Gmail / mailto links for the bank email. */
export type BranchHints = { ifsc?: string; branch?: string; accountTail?: string; place?: string; city?: string; bank?: string };
export type BranchInfo = { bank: string; branch: string; city: string; state: string; ifsc: string };

const IFSC = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i;

/** Known banks, as people say them (English and Hindi), to the name used in the IFSC dataset. */
const BANKS: [RegExp, string][] = [
  [/\b(?:sbi|state bank(?: of india)?)\b|एसबीआई|स्टेट बैंक/i, 'SBI'], [/\bpnb\b|punjab national|पंजाब नेशनल/i, 'PNB'], [/\bhdfc\b|एचडीएफसी/i, 'HDFC'],
  [/\bicici\b|आईसीआईसीआई/i, 'ICICI'], [/\baxis\b|एक्सिस/i, 'AXIS'], [/\bcanara\b|केनरा/i, 'CANARA'], [/\bkotak\b|कोटक/i, 'KOTAK'],
  [/\bbank of baroda\b|\bbob\b|बैंक ऑफ बड़ौदा/i, 'BOB'], [/\bunion bank\b|यूनियन बैंक/i, 'UNION'], [/\bidbi\b/i, 'IDBI'],
];
const STOP = new Set(('my the a an of in at on near from is are was and account ac no number num ifsc branch bank code with ends ending ' +
  'है हैं में की का के और शाखा ब्रांच बैंक खाता नंबर मेरा मेरी').split(' '));
const TOKEN = /[\p{L}\p{M}]+/gu;
const CUE = /(?:\bbranch|शाखा|ब्रांच)/iu;

/** From the words after a place cue: "Kakadeo, Kanpur" or "Kakadeo Kanpur" -> place and city. Takes at most two place words. */
function placeCity(rest: string): { place?: string; city?: string } {
  const [first, second] = rest.split(/[.;!?\n]/)[0].split(',');
  const words = (x = '') => { const out: string[] = []; for (const w of x.match(TOKEN) ?? []) { if (STOP.has(w.toLowerCase())) break; out.push(w); } return out; };
  const a = words(first).slice(0, 3);
  if (second !== undefined) { const c = words(second)[0]; return a.length ? { place: a.slice(0, 2).join(' '), ...(c && { city: c }) } : {}; }
  if (a.length >= 2) return { place: a.slice(0, -1).slice(0, 2).join(' '), city: a[a.length - 1] };
  return a.length ? { place: a[0] } : {};
}

function placeHints(text: string, branch?: string): BranchHints {
  const out: BranchHints = {};
  const bankHit = BANKS.find(([re]) => re.test(text));
  if (bankHit) out.bank = bankHit[1];
  const cueAt = CUE.exec(text);
  const rest = cueAt ? text.slice(cueAt.index + cueAt[0].length).replace(/^\s*(?:,|\b(?:in|at|of)\b|में)?\s*/iu, '') : undefined;
  let found: { place?: string; city?: string } = {};
  if (branch) {
    const lead = branch.split(' ').filter((_w, i, all) => !(all.slice(0, i + 1).every(x => STOP.has(x.toLowerCase()) || BANKS.some(([re]) => re.test(x)))));
    found = { place: lead.join(' ') || branch, city: rest === undefined ? undefined : placeCity(rest).place };           // "Kakadeo branch Kanpur"
  } else if (cueAt && /[\p{L}\p{M}]\s*(?:शाखा|ब्रांच)/u.test(text)) {
    const m = /([\p{L}\p{M}]+(?:\s[\p{L}\p{M}]+)?)\s*(?:शाखा|ब्रांच)/u.exec(text);                      // "काकादेव शाखा कानपुर"
    if (m && !STOP.has(m[1])) found = { place: m[1], city: rest === undefined ? undefined : placeCity(rest).place };
  } else if (rest !== undefined) {
    found = placeCity(rest);                                                                              // "branch Kakadeo, Kanpur"
  } else if (bankHit) {
    const m = bankHit[0].exec(text)!;
    found = placeCity(text.slice(m.index + m[0].length));                                                // "SBI Kakadeo, Kanpur"
  }
  if (found.place) out.place = found.place;
  if (found.city && found.city.toLowerCase() !== found.place?.toLowerCase()) out.city = found.city;
  return out;
}

export function parseBranchHints(words: string[]): BranchHints {
  const text = words.join(' ');
  const out: BranchHints = {};
  const ifsc = text.match(IFSC)?.[0];
  if (ifsc) out.ifsc = ifsc.toUpperCase();
  const branch = text.match(/\b([A-Za-z]+(?:\s[A-Za-z]+)?)\s+branch\b/i)?.[1]?.replace(/^(?:my|the|at|in|of|from|near|a)\s+/i, '');
  if (branch && !/^(?:my|the|a|this|that|home|main)?$/i.test(branch)) out.branch = branch;
  if (out.branch && /^(?:mera|meri|mere|hamara|apna|my)$/i.test(out.branch)) delete out.branch;
  Object.assign(out, placeHints(text, out.branch));
  // "my branch is Kakadeo, Kanpur" / "mera branch Kakadeo Kanpur hai": the place, then the city.
  const named = text.match(/\bbranch\s+(?:is\s+|hai\s+|:\s*)?(?:in\s+|at\s+)?([A-Za-z]+),?\s+(?:in\s+)?([A-Za-z]+)\b/i);
  const stop = /^(?:is|hai|in|at|of|and|aur|the|today|me|mein|se|ka|ki|ke|branch)$/i;
  if (named && !stop.test(named[1]) && !stop.test(named[2])) { out.place = named[1]; out.city = named[2]; }
  const acct = text.match(/\b(?:a\/c|acc(?:oun)?t)(?:\s*(?:no\.?|number|num))?(?:\s*(?:is|ends?(?:\s+(?:in|with))?|ending(?:\s+(?:in|with))?))?\s*[:#-]?\s*((?:X|x|\*|\d)[\dXx* -]{2,22}\d)\b/i)?.[1];
  const digits = acct?.replace(/\D/g, '') ?? '';
  if (digits.length >= 4) out.accountTail = digits.slice(-4);
  return out;
}

export const maskAccount = (tail?: string) => tail ? 'XXXX' + tail.replace(/\D/g, '').slice(-4) : '';

/** SBI's public branch-email pattern: sbi.<last five digits of the IFSC>@sbi.co.in. */
export function sbiBranchEmail(ifsc = '') {
  const m = /^SBIN0(\d{6})$/i.exec(ifsc.trim());
  return m ? 'sbi.' + m[1].slice(1) + '@sbi.co.in' : '';
}

/** Official grievance addresses read from the bank's own contact page. Only add a bank after checking its page. */
export const BANK_CC: Record<string, { email: string; url: string; checked: string }> = {
  SBIN: { email: 'customercare@sbi.co.in', url: 'https://sbi.bank.in/web/customer-care/contact-us', checked: '2026-12-13' },
};

export async function lookupIfsc(ifsc: string, fetcher: typeof fetch = fetch): Promise<BranchInfo | null> {
  if (!IFSC.test(ifsc)) return null;
  try {
    const r = await fetcher('https://ifsc.razorpay.com/' + encodeURIComponent(ifsc.toUpperCase()));
    if (!r.ok) return null;
    const j = await r.json();
    return j?.BANK ? { bank: j.BANK, branch: j.BRANCH || '', city: j.CITY || '', state: j.STATE || '', ifsc: ifsc.toUpperCase() } : null;
  } catch { return null; }
}

/** A branch named by place ("Kakadeo, Kanpur") to its IFSC. The brain searches Razorpay's IFSC dataset and re-checks the record; null when it is not sure. */
export async function findBranchIfsc(h: BranchHints, resolver: Pick<typeof brainResolver, 'run'> = brainResolver, fetcher: (url: string, init: RequestInit) => Promise<Response> = brainFetch): Promise<BranchInfo | null> {
  if (!h.place || !h.city) return null;
  try {
    const j = await resolver.run('branch', async url => {
      const r = await fetcher(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bank: h.bank, place: h.place, city: h.city }), signal: AbortSignal.timeout(25_000) });
      if (r.status >= 500) throw 'offline';
      return r.ok ? await r.json() : null;
    });
    const b = j?.ok ? j.branch : null;
    // the same check the brain made, repeated here: never fill an IFSC for a branch that does not name the place and city
    const named = (x: string, w: string) => (' ' + (x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ').includes(' ' + w.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ');
    if (!b || !IFSC.test(b.ifsc || '') || !(named(b.branch, h.place) || named(b.address, h.place)) || ![b.city, b.address, b.branch].some(x => named(x, h.city!))) return null;
    return { bank: b.bank, branch: b.branch || '', city: b.city || '', state: b.state || '', ifsc: String(b.ifsc).toUpperCase() };
  } catch { return null; }
}

// Gmail's compose link handles about 8,000 characters; keep a margin so a full letter fits.
export const GMAIL_URL_LIMIT = 7000;
const enc = (s: string) => encodeURIComponent(s);

export function gmailComposeUrl(m: { to?: string; cc?: string; subject: string; body: string }) {
  return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + enc(m.to || '') + (m.cc ? '&cc=' + enc(m.cc) : '') + '&su=' + enc(m.subject) + '&body=' + enc(m.body);
}
export function mailtoUrl(m: { to?: string; cc?: string; subject: string; body: string }) {
  return 'mailto:' + enc(m.to || '').replace(/%40/g, '@') + '?' + (m.cc ? 'cc=' + enc(m.cc) + '&' : '') + 'subject=' + enc(m.subject) + '&body=' + enc(m.body);
}
export const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

/** Gmail on desktop, the Gmail app via mailto on Android. A very long body is trimmed in the link only, with a note to paste the rest. */
export function openInGmail(m: { to?: string; cc?: string; subject: string; body: string }, open: (url: string) => void = u => { if (u.startsWith('mailto:')) window.location.href = u; else window.open(u, '_blank', 'noopener'); }) {
  if (isAndroid()) { open(mailtoUrl(m)); return; }
  let url = gmailComposeUrl(m);
  if (url.length > GMAIL_URL_LIMIT) {
    const note = '\n\n[Message shortened in the link. Paste the rest from Turant.]';
    let cut = m.body.length;
    while (cut > 200 && (url = gmailComposeUrl({ ...m, body: m.body.slice(0, cut).replace(/\s+\S*$/, '') + note })).length > GMAIL_URL_LIMIT) cut -= 100;
  }
  open(url);
}

/** To and Cc for a bank letter from what the person said: the SBI branch pattern (labelled "please check") and the bank's checked grievance address. */
export function bankRecipients(hints: BranchHints = recallBranchHints()) {
  const ifsc = (hints.ifsc || '').toUpperCase();
  return { to: sbiBranchEmail(ifsc), cc: BANK_CC[ifsc.slice(0, 4)]?.email || '' };
}

const KEY = 'turant.branchHints';
export function rememberBranchHints(words: string[]) {
  const next = { ...recallBranchHints(), ...parseBranchHints(words) };
  try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
}
export function recallBranchHints(): BranchHints {
  try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { return {}; }
}
