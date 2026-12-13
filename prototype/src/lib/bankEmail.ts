/** Branch details the person tells Turant, the IFSC lookup, and the Gmail / mailto links for the bank email. */
export type BranchHints = { ifsc?: string; branch?: string; accountTail?: string };
export type BranchInfo = { bank: string; branch: string; city: string; state: string; ifsc: string };

const IFSC = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i;

export function parseBranchHints(words: string[]): BranchHints {
  const text = words.join(' ');
  const out: BranchHints = {};
  const ifsc = text.match(IFSC)?.[0];
  if (ifsc) out.ifsc = ifsc.toUpperCase();
  const branch = text.match(/\b([A-Za-z]+(?:\s[A-Za-z]+)?)\s+branch\b/i)?.[1]?.replace(/^(?:my|the|at|in|of|from|near|a)\s+/i, '');
  if (branch && !/^(?:my|the|a|this|that|home|main)?$/i.test(branch)) out.branch = branch;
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
