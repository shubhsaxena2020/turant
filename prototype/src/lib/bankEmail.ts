/** Branch details the person tells Turant, the IFSC lookup, and the Gmail / mailto links for the bank email. */
export type BranchHints = { ifsc?: string; branch?: string; accountTail?: string };
export type BranchInfo = { bank: string; branch: string; city: string; state: string; ifsc: string };

const IFSC = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i;

export function parseBranchHints(words: string[]): BranchHints {
  const text = words.join(' ');
  const out: BranchHints = {};
  const ifsc = text.match(IFSC)?.[0];
  if (ifsc) out.ifsc = ifsc.toUpperCase();
  const branch = text.match(/\b([A-Za-z][A-Za-z .'-]{1,30}?)\s+branch\b/i)?.[1]?.trim().replace(/^(?:my|the|at|in|of|from)\s+/i, '');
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

export const GMAIL_URL_LIMIT = 1800;
const enc = (s: string) => encodeURIComponent(s);

export function gmailComposeUrl(m: { to?: string; cc?: string; subject: string; body: string }) {
  return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + enc(m.to || '') + (m.cc ? '&cc=' + enc(m.cc) : '') + '&su=' + enc(m.subject) + '&body=' + enc(m.body);
}
export function mailtoUrl(m: { to?: string; cc?: string; subject: string; body: string }) {
  return 'mailto:' + enc(m.to || '').replace(/%40/g, '@') + '?' + (m.cc ? 'cc=' + enc(m.cc) + '&' : '') + 'subject=' + enc(m.subject) + '&body=' + enc(m.body);
}
export const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

/** Gmail on desktop, the Gmail app via mailto on Android. A very long body is trimmed in the link only, with a note to paste the rest. */
export function openInGmail(m: { to?: string; cc?: string; subject: string; body: string }, open: (url: string) => void = u => { window.open(u, '_blank', 'noopener'); }) {
  if (isAndroid()) { open(mailtoUrl(m)); return; }
  let body = m.body, url = gmailComposeUrl({ ...m, body });
  while (url.length > GMAIL_URL_LIMIT && body.length > 200) {
    body = body.slice(0, Math.max(200, body.length - Math.ceil((url.length - GMAIL_URL_LIMIT) / 3) - 5)).replace(/\s+\S*$/, '') + '\n\n[Message shortened in the link. Paste the rest from Turant.]';
    url = gmailComposeUrl({ ...m, body });
  }
  open(url);
}

const KEY = 'turant.branchHints';
export function rememberBranchHints(words: string[]) {
  const next = { ...recallBranchHints(), ...parseBranchHints(words) };
  try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
}
export function recallBranchHints(): BranchHints {
  try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { return {}; }
}
