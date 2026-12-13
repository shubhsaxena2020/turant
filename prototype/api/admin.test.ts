import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { GET, maskEmail } from './admin';
import { getAccounts } from '../server/http.mjs';

const origin = 'https://turant.example', key = 'fixture'.repeat(5), secret = randomBytes(32).toString('hex');
const ask = (token?: string) => GET(new Request(origin + '/api/admin', { headers: token ? { authorization: 'Bearer ' + token } : {} }));
async function account(email: string, name = 'Asha Verma') {
  const r = await getAccounts().service('signup', { body: { email, name, password: 'a sample password' } });
  return r.body.access as string;
}
let admin: string, other: string;
beforeEach(async () => {
  vi.stubEnv('JWT_SECRET', secret);
  vi.stubEnv('ADMIN_EMAILS', 'Boss@Turant.test, other@x.test');
  vi.stubEnv('TURANT_BRAIN_URL', 'https://brain.invalid');
  vi.stubEnv('TURANT_BRAIN_SECRET', key);
  const store = getAccounts().store;
  store.users.clear(); store.profiles.clear(); store.tokens.clear(); store.attempts = [];
}, 30000);
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('masks emails', () => expect(maskEmail('asha@gmail.com')).toBe('a***@g***.com'));

it('401 without token, 403 for a non-admin, shape for an admin, and brain data passes through', async () => {
  admin = await account('boss@turant.test', 'Boss');
  other = await account('someone@gmail.com');
  expect((await ask()).status).toBe(401);
  expect((await ask('garbage')).status).toBe(401);
  const denied = await ask(other);
  expect(denied.status).toBe(403);
  expect(JSON.stringify(await denied.json())).not.toContain('accounts');
  const snapshot = { online: true, uptime_s: 5, counters: { chat_turns: 2 } };
  const upstream = vi.fn(async () => Response.json(snapshot));
  vi.stubGlobal('fetch', upstream);
  const r = await ask(admin);
  expect(r.status).toBe(200);
  const body = await r.json();
  expect(upstream).toHaveBeenCalledWith('https://brain.invalid/v1/admin', expect.objectContaining({ headers: { 'x-turant-key': key } }));
  expect(body.accounts).toMatchObject({ total: 2, signups_today: 2, active_sessions: 2 });
  expect(body.accounts.signups_7d_by_day).toHaveLength(7);
  expect(body.accounts.signups_7d_by_day[6].count).toBe(2);
  expect(body.accounts.recent_accounts).toHaveLength(2);
  expect(JSON.stringify(body.accounts.recent_accounts)).not.toMatch(/someone|boss@|Asha|password/);
  expect(body.accounts.recent_accounts.map((a: { email: string }) => a.email)).toContain('s***@g***.com');
  expect(body.rate_limit_hits_1h).toBeGreaterThanOrEqual(2);
  expect(body.brain).toEqual(snapshot);
  expect(typeof body.generated_at).toBe('string');
}, 30000);

it('reports the brain as offline instead of failing', async () => {
  admin = await account('boss@turant.test', 'Boss');
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down'); }));
  const r = await ask(admin);
  expect(r.status).toBe(200);
  expect((await r.json()).brain).toMatchObject({ online: false });
}, 30000);
