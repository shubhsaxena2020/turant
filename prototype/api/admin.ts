// Operations console data for the Turant team. Gated by ADMIN_EMAILS (comma-separated); see harness/ADMIN.md.
import { getAccounts } from '../server/http.mjs';
import { lastDays } from '../server/storage.mjs';

const headers = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const json = (status: number, body: unknown) => Response.json(body, { status, headers });

export function maskEmail(email: string) {
  const [local = '', domain = ''] = email.split('@');
  const dot = domain.indexOf('.');
  const host = dot > 0 ? domain.slice(0, dot) : domain;
  return `${local.slice(0, 1)}***@${host.slice(0, 1)}***${dot > 0 ? domain.slice(dot) : ''}`;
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
    const [s, brain] = await Promise.all([Promise.resolve(store.stats(now)).then((r: any) => { db_ms = Date.now() - t0; return r; }), brainStatus()]);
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
      rate_limit_hits_1h: s.rate_limit_hits_1h,
      brain,
      db_ms,
      generated_at: now.toISOString(),
    });
  } catch {
    return json(503, { error: 'The database is not answering.' });
  }
}
