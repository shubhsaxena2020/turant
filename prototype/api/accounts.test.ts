import { beforeEach, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { createAccounts } from '../server/accounts.mjs';
import { MemoryStore } from '../server/storage.mjs';
import { decodeJwt } from 'jose';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { handler } from '../server/http.mjs';

describe('account lifecycle', () => {
  // These integration checks perform several real scrypt operations on a shared CPU.
  const hashBatchTimeout = 30000;
  let store: MemoryStore, dispatch: ReturnType<typeof createAccounts>, time: number;
  const body = { email: 'Demo@Example.test', name: 'Demo', password: 'a sample password' };
  const signup = () => dispatch('signup', { body });
  beforeEach(() => {
    time = Date.now();
    store = new MemoryStore();
    dispatch = createAccounts(store, randomBytes(32).toString('hex'), { now: () => new Date(time) });
  });
  it('normalizes email, salts scrypt and exposes only public data', async () => {
    const a = await signup(),
      b = await dispatch('signup', { body: { ...body, email: 'other@example.test' } });
    expect(a.body.profile.email).toBe('demo@example.test');
    expect(store.user(a.body.profile.id).password_hash).toMatch(/^scrypt\$/);
    expect(store.user(a.body.profile.id).password_hash).not.toBe(store.user(b.body.profile.id).password_hash);
    expect(JSON.stringify(a.body.profile)).not.toContain('password');
    expect(store.tokens.has(a.refresh)).toBe(false);
    expect(decodeJwt(a.body.access)).toMatchObject({ iss: 'turant', aud: 'turant-app', ver: 0 });
  });
  it('expires access at 15 minutes, renews with the cookie and expires refresh at 30 days', async () => {
    const a = await signup();
    time += 900000;
    expect((await dispatch('profile', { access: a.body.access })).status).toBe(401);
    const b = await dispatch('refresh', { refresh: a.refresh });
    expect(b.status).toBe(200);
    time += 30 * 86400000;
    expect((await dispatch('refresh', { refresh: b.refresh })).status).toBe(401);
  });
  it('records only successful logins and scopes recent devices and exports to the authenticated user', async () => {
    const a = await signup();
    const b = await dispatch('signup', { body: { ...body, email: 'second@example.test' }, userAgent: 'Linux Android Mobile' });
    await dispatch('signin', { body: { ...body, password: 'wrong' }, userAgent: 'Tablet' });
    await dispatch('refresh', { refresh: a.refresh });
    for (const action of ['profile', 'export']) {
      expect((await dispatch(action)).status).toBe(401);
      const spoof = { id: b.body.profile.id, user_id: b.body.profile.id };
      const result = await dispatch(action, { access: a.body.access, body: spoof });
      expect(result.body.recent_signins).toEqual([{ at: new Date(time).toISOString(), device: 'Unknown device' }]);
      expect((await dispatch(action, { access: b.body.access })).body.recent_signins[0].device).toBe('Phone');
    }
    for (let i = 0; i < 5; i++) {
      time += 1000;
      await dispatch('signin', { body, userAgent: 'Macintosh' });
    }
    const { recent_signins } = (await dispatch('profile', { access: a.body.access })).body;
    expect(recent_signins).toHaveLength(5);
    expect(recent_signins[0]).toEqual({ at: new Date(time).toISOString(), device: 'Computer' });
    expect(recent_signins.every((s: { device: string }) => s.device === 'Computer')).toBe(true);
  }, hashBatchTimeout);
  it('rotates atomically and revokes the reused family only', async () => {
    const a = await signup(),
      other = await dispatch('signin', { body });
    const [b, replay] = await Promise.all([
      dispatch('refresh', { refresh: a.refresh }),
      dispatch('refresh', { refresh: a.refresh }),
    ]);
    expect(b.refresh).not.toEqual(a.refresh);
    expect(replay.status).toBe(401);
    expect((await dispatch('refresh', { refresh: b.refresh })).status).toBe(401);
    expect((await dispatch('refresh', { refresh: other.refresh })).status).toBe(200);
  });
  it('revokes a still-live family when an expired ancestor is reused', async () => {
    const first = await signup();
    time += 29 * 86400000;
    const next = await dispatch('refresh', {refresh: first.refresh});
    time += 2 * 86400000;
    expect((await dispatch('refresh', {refresh: first.refresh})).status).toBe(401);
    expect((await dispatch('refresh', {refresh: next.refresh})).status).toBe(401);
  });
  it('signout revokes one session and signout-all invalidates every access and refresh token', async () => {
    const a = await signup(),
      b = await dispatch('signin', { body });
    await dispatch('signout', { refresh: a.refresh });
    expect((await dispatch('refresh', { refresh: a.refresh })).status).toBe(401);
    expect((await dispatch('profile', { access: b.body.access })).status).toBe(200);
    await dispatch('signout-all', { access: b.body.access });
    for (const r of [a, b]) {
      expect((await dispatch('profile', { access: r.body.access })).status).toBe(401);
      expect((await dispatch('refresh', { refresh: r.refresh })).status).toBe(401);
    }
  });
  it('limits failed signins by normalized email and expires the window', async () => {
    await signup();
    for (let i = 0; i < 5; i++)
      expect((await dispatch('signin', { body: { ...body, password: 'incorrect' } })).body.error).toBe(
        'Email or password is wrong',
      );
    expect((await dispatch('signin', { body })).status).toBe(429);
    time += 900001;
    expect((await dispatch('signin', { body })).status).toBe(200);
  }, hashBatchTimeout);
  it('limits signups and signins independently per IP', async () => {
    for (let i = 0; i < 5; i++) await dispatch('signup', { body: { ...body, email: i + '@example.test' } });
    expect((await signup()).status).toBe(429);
    for (let i = 0; i < 20; i++)
      expect((await dispatch('signin', { body: { ...body, email: i + '@missing.test' } })).status).toBe(401);
    expect((await dispatch('signin', { body })).status).toBe(429);
    expect((await dispatch('signin', { ip: 'elsewhere', body })).status).toBe(401);
  }, hashBatchTimeout);
  it('validates profiles, exports only profile data and deletes the account on explicit confirmation', async () => {
    const a = await signup(),
      access = a.body.access,
      p = a.body.profile;
    for (const patch of [
      { phone: '111' },
      { name: '' },
      { speech_lang: 'bad' },
      { bank: 'Any' },
      { city: 'x'.repeat(81) },
      { voice_on: 'no' },
    ])
      expect((await dispatch('save', { access, body: { ...p, ...patch } })).status).toBe(400);
    await dispatch('save', { access, body: { ...p, city: 'Kanpur', name: 'Shubh', phone: '+919876543210' } });
    const exported = await dispatch('export', { access });
    expect(exported.body).toMatchObject({ city: 'Kanpur', name: 'Shubh' });
    expect(exported.body).not.toHaveProperty('password_hash');
    expect((await dispatch('delete', { access })).status).toBe(400);
    expect((await dispatch('delete', { access, body: { confirm: 'DELETE' } })).status).toBe(200);
    expect(store.users.size + store.profiles.size + store.tokens.size).toBe(0);
    expect((await dispatch('profile', { access })).status).toBe(401);
  });
});

it('requires a same-origin JSON mutation from the Turant client', async () => {
  const server = createServer(handler);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  async function post(headers: Record<string, string>) {
    return fetch(origin + '/api/auth/signin', { method: 'POST', headers, body: '{}' });
  }
  try {
    const headers = { Origin: origin, 'X-Turant-Client': '1', 'Content-Type': 'application/json' };
    expect((await post({ ...headers, Origin: '' })).status).toBe(403);
    expect((await post({ ...headers, 'X-Turant-Client': '' })).status).toBe(403);
    expect((await post({ ...headers, 'Content-Type': 'text/plain' })).status).toBe(415);
    const response = await post({ ...headers, Origin: 'https://example.test' });
    expect(response.status).toBe(403);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
