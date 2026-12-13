// Operations console data for the Turant team. Gated by ADMIN_EMAILS (comma-separated); see harness/ADMIN.md.
import { getAccounts } from '../server/http.mjs';
import { adminSetPassword } from '../server/accounts.mjs';
import { lastDays } from '../server/storage.mjs';

const headers = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const json = (status: number, body: unknown) => Response.json(body, { status, headers });

export function maskEmail(email: string) {
  const [local = '', domain = ''] = email.split('@');
  const dot = domain.indexOf('.');
  const host = dot > 0 ? domain.slice(0, dot) : domain;
  return `${local.slice(0, 1)}***@${host.slice(0, 1)}***${dot > 0 ? domain.slice(dot) : ''}`;
}

type StoredUser = { id: string; email: string; name: string; created_at: Date | string; phone: string; city: string; state: string; bank: string; speech_lang: string; sessions: number; recent_signins: { at: string; device?: string }[] };

// Admin-only, unmasked. Only reached after the ADMIN_EMAILS check. Capped at 200 rows.
function consoleData(data: { users: StoredUser[]; signins_recorded: boolean }) {
  const iso = (d: Date | string) => new Date(d).toISOString();
  const users = data.users.slice(0, 200).map((u) => ({
    id: u.id, name: u.name, email: u.email, phone: u.phone, city: u.city, state: u.state, bank: u.bank, speech_lang: u.speech_lang,
    created_at: iso(u.created_at), last_signin: u.recent_signins[0]?.at ?? null, signin_count: data.signins_recorded ? u.recent_signins.length : null,
    active_sessions: u.sessions,
  }));
  const signins = data.signins_recorded
    ? data.users.flatMap((u) => u.recent_signins.map((e) => ({ at: e.at, name: u.name, email: u.email, device: e.device ?? 'Unknown device', result: 'Signed in' })))
        .sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 200)
    : [];
  return {
    users, signins, signins_recorded: data.signins_recorded,
    signins_note: data.signins_recorded
      ? 'Shows each account\'s last 5 successful sign-ins. Sign-outs and failed sign-ins are not recorded by the server (failed attempts only count toward rate limits).'
      : 'Sign-in history needs the recent_signins column (migration 002_recent_signins.sql is not applied on this database).',
    cases_stored: false,
    cases_note: 'The server stores no cases. Cases and their agent steps stay on each user\'s phone; the database keeps only accounts, profiles and sessions.',
  };
}
async function brainStatus() {
  const url = process.env.TURANT_BRAIN_URL?.replace(/\/$/, ''), key = process.env.TURANT_BRAIN_SECRET;
  if (!url || !key || key.length < 24) return { online: false, error: 'Brain is not configured.' };
  try {
    const r = await fetch(url + '/v1/admin', { redirect: 'error', headers: { 'x-turant-key': key }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) return { online: false, error: 'Brain answered ' + r.status + '.' };
    return await r.json();
  } catch {
    return { online: false, error: 'Brain did not answer within 4 seconds.' };
  }
}

export async function GET(req: Request) {
  const access = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!access) return json(401, { error: 'Please sign in.' });
  let store, service;
  try { ({ store, service } = getAccounts()); } catch { return json(503, { error: 'Accounts are temporarily unavailable.' }); }
  const who = await service('profile', { access });
  if (who.status !== 200) return json(401, { error: 'Please sign in again.' });
  const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!admins.includes(String(who.body.email).toLowerCase())) return json(403, { error: 'This console is for the Turant team.' });
  const now = new Date();
  try {
    const t0 = Date.now();
    let db_ms = 0;
    const [s, brain, data] = await Promise.all([Promise.resolve(store.stats(now)).then((r: any) => { db_ms = Date.now() - t0; return r; }), brainStatus(), Promise.resolve(store.adminData(now))]);
    const days = lastDays(now);
    return json(200, {
      accounts: {
        total: s.total,
        signups_today: s.by_day[days[6]] ?? 0,
        signups_7d_by_day: days.map((day) => ({ day, count: s.by_day[day] ?? 0 })),
        active_sessions: s.active_sessions,
        signins_24h: s.signins_24h,
        recent_accounts: s.recent.map((u: { email: string; name: string; created_at: Date | string }) => ({
          email: maskEmail(u.email), initial: (u.name.trim()[0] ?? '?').toUpperCase(), created_at: new Date(u.created_at).toISOString(),
        })),
      },
      console: consoleData(data),
      rate_limit_hits_1h: s.rate_limit_hits_1h,
      brain,
      db_ms,
      generated_at: now.toISOString(),
    });
  } catch {
    return json(503, { error: 'The database is not answering.' });
  }
}

// Admin-only: set a new password for any account (no password is ever stored or shown in readable form).
export async function POST(req: Request) {
  const access = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!access) return json(401, { error: 'Please sign in.' });
  let store, service;
  try { ({ store, service } = getAccounts()); } catch { return json(503, { error: 'Accounts are temporarily unavailable.' }); }
  const who = await service('profile', { access });
  if (who.status !== 200) return json(401, { error: 'Please sign in again.' });
  const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!admins.includes(String(who.body.email).toLowerCase())) return json(403, { error: 'This console is for the Turant team.' });
  let body: { action?: string; email?: string; password?: string };
  try { body = await req.json(); } catch { return json(400, { error: 'Bad request.' }); }
  if (body.action !== 'reset-password') return json(400, { error: 'Unknown action.' });
  try {
    const r = await adminSetPassword(store, body.email, body.password);
    return json(r.status, r.body);
  } catch { return json(503, { error: 'The database is not answering.' }); }
}
