import postgres from 'postgres';

const IST = 19800000;
export const lastDays = (now) => Array.from({ length: 7 }, (_, i) => new Date(+now + IST - (6 - i) * 86400000).toISOString().slice(0, 10));
// Both adapters run a request in one transaction. Keys serialize overlapping
// rate-limit buckets and user/family operations across serverless instances.
export class MemoryStore {
  users = new Map();
  profiles = new Map();
  tokens = new Map();
  attempts = [];
  tail = Promise.resolve();
  transaction(keys, fn) {
    const result = this.tail.then(() => fn(this));
    this.tail = result.catch(() => {});
    return result;
  }
  byEmail(email) {
    return [...this.users.values()].find((u) => u.email === email);
  }
  user(id) {
    return this.users.get(id);
  }
  create(u, p) {
    this.users.set(u.id, u);
    this.profiles.set(u.id, p);
  }
  profile(id) {
    return this.profiles.get(id);
  }
  saveSignins(id, entries) {
    this.user(id).recent_signins = entries;
  }
  save(id, name, p) {
    this.user(id).name = name;
    this.profiles.set(id, p);
  }
  remove(id) {
    this.users.delete(id);
    this.profiles.delete(id);
    for (const [hash, t] of this.tokens) if (t.user_id === id) this.tokens.delete(hash);
  }
  insertToken(t) {
    this.tokens.set(t.token_hash, t);
  }
  token(hash) {
    return this.tokens.get(hash);
  }
  use(hash, now) {
    this.token(hash).used_at = now;
  }
  revoke(family, now) {
    for (const t of this.tokens.values()) if (t.family_id === family) t.revoked_at = now;
  }
  setPassword(id, hash) {
    this.user(id).password_hash = hash;
  }
  invalidate(id, now) {
    this.user(id).token_version++;
    for (const t of this.tokens.values()) if (t.user_id === id) t.revoked_at = now;
  }
  // Read-only numbers for the admin console. Day buckets are India time (UTC+5:30).
  stats(now) {
    const day = (d) => new Date(+d + IST).toISOString().slice(0, 10);
    const users = [...this.users.values()];
    const by = Object.fromEntries(lastDays(now).map((d) => [d, 0]));
    for (const u of users) if (day(u.created_at) in by) by[day(u.created_at)]++;
    const signins = users.flatMap((u) => u.recent_signins ?? []).filter((e) => +now - +new Date(e.at) <= 86400000).length;
    return {
      total: users.length,
      by_day: by,
      active_sessions: [...this.tokens.values()].filter((t) => !t.revoked_at && !t.used_at && +new Date(t.expires_at) > +now).length,
      signins_24h: signins,
      recent: users.sort((a, b) => +b.created_at - +a.created_at).slice(0, 10).map(({ email, name, created_at }) => ({ email, name, created_at })),
      rate_limit_hits_1h: this.attempts.filter((a) => +now - +a.at <= 3600000).length,
    };
  }
  // Read-only listing for the admin console: newest 200 accounts with profile fields, sessions and sign-in history.
  adminData(now) {
    const sessions = new Map();
    for (const t of this.tokens.values()) if (!t.revoked_at && !t.used_at && +new Date(t.expires_at) > +now) sessions.set(t.user_id, (sessions.get(t.user_id) ?? 0) + 1);
    const users = [...this.users.values()].sort((a, b) => +b.created_at - +a.created_at).slice(0, 200).map((u) => {
      const { phone = '', city = '', state = '', bank = '', speech_lang = '' } = this.profiles.get(u.id) ?? {};
      return { id: u.id, email: u.email, name: u.name, created_at: u.created_at, phone, city, state, bank, speech_lang, sessions: sessions.get(u.id) ?? 0, recent_signins: u.recent_signins ?? [] };
    });
    return { users, signins_recorded: true };
  }

  count(bucket, since) {
    return this.attempts.filter((a) => a.bucket === bucket && a.at >= since).length;
  }
  hit(bucket, at) {
    this.attempts = this.attempts.filter((a) => +at - +a.at <= 3600000);
    this.attempts.push({ bucket, at });
  }
}

class PostgresTransaction {
  constructor(sql) {
    this.sql = sql;
  }
  async byEmail(email) {
    return (await this.sql`select * from users where email=${email} for update`)[0];
  }
  async user(id) {
    return (await this.sql`select * from users where id=${id} for update`)[0];
  }
  async create(u, p) {
    await this.sql`insert into users ${this.sql(u)}`;
    await this.sql`insert into profiles ${this.sql({ user_id: u.id, ...p })}`;
  }
  async profile(id) {
    return (await this.sql`select * from profiles where user_id=${id}`)[0];
  }
  async saveSignins(id, entries) {
    // Savepoint: if migration 002 is not applied yet, sign-in still succeeds without the history.
    await this.sql
      .savepoint((sp) => sp`update users set recent_signins=${this.sql.json(entries)} where id=${id}`)
      .catch(() => {});
  }
  async save(id, name, p) {
    await this.sql`update users set name=${name} where id=${id}`;
    await this.sql`update profiles set ${this.sql(p)} where user_id=${id}`;
  }
  async remove(id) {
    await this.sql`delete from users where id=${id}`;
  }
  async insertToken(t) {
    await this.sql`insert into refresh_tokens ${this.sql(t)}`;
  }
  async token(hash) {
    return (await this.sql`select * from refresh_tokens where token_hash=${hash}`)[0];
  }
  async use(hash, now) {
    await this.sql`update refresh_tokens set used_at=${now} where token_hash=${hash}`;
  }
  async revoke(family, now) {
    await this.sql`update refresh_tokens set revoked_at=${now} where family_id=${family}`;
  }
  async setPassword(id, hash) {
    await this.sql`update users set password_hash=${hash} where id=${id}`;
  }
  async invalidate(id, now) {
    await this.sql`update users set token_version=token_version+1 where id=${id}`;
    await this.sql`update refresh_tokens set revoked_at=${now} where user_id=${id}`;
  }
  async count(bucket, since) {
    return Number(
      (await this.sql`select count(*) as n from rate_limits where bucket=${bucket} and attempted_at>=${since}`)[0]
        .n,
    );
  }
  async hit(bucket, now) {
    await this.sql`delete from rate_limits where attempted_at<${new Date(+now - 3600000)}`;
    await this.sql`insert into rate_limits values (${bucket},${now})`;
  }
}
export class PostgresStore {
  constructor(url) {
    this.sql = postgres(url, { max: 3, prepare: false, onnotice() {} });
    this.ready = this.ensureSignins();
  }
  // Migration 002 (approved 13 Dec): add users.recent_signins once, only if it is missing. Never throws.
  async ensureSignins() {
    try {
      const [{ n }] = await this.sql`select count(*)::int as n from information_schema.columns where table_name='users' and column_name='recent_signins'`;
      if (n) return;
      await this.sql`alter table users add column if not exists recent_signins jsonb not null default '[]'::jsonb`;
      await this.sql`insert into schema_migrations values ('002_recent_signins.sql') on conflict do nothing`.catch(() => {});
    } catch {}
  }
  async stats(now) {
    await this.ready;
    const sql = this.sql;
    const first = new Date(+now - 8 * 86400000);
    const [[a], [b], recent, created, [c]] = await Promise.all([
      sql`select count(*)::int as n from users`,
      sql`select count(*)::int as n from refresh_tokens where revoked_at is null and used_at is null and expires_at>${now}`,
      sql`select email, name, created_at from users order by created_at desc limit 10`,
      sql`select created_at from users where created_at>=${first}`,
      sql`select count(*)::int as n from rate_limits where attempted_at>=${new Date(+now - 3600000)}`,
    ]);
    // Older databases may not have migration 002 (recent_signins); sign-ins are then unknown.
    const signins = await sql`select count(*)::int as n from users u, jsonb_array_elements(u.recent_signins) e where (e->>'at')::timestamptz>=${new Date(+now - 86400000)}`
      .then((r) => r[0].n, () => null);
    const day = (d) => new Date(+d + IST).toISOString().slice(0, 10);
    const by = Object.fromEntries(lastDays(now).map((d) => [d, 0]));
    for (const r of created) if (day(r.created_at) in by) by[day(r.created_at)]++;
    return { total: a.n, by_day: by, active_sessions: b.n, signins_24h: signins, recent, rate_limit_hits_1h: c.n };
  }
  async adminData(now) {
    await this.ready;
    const sql = this.sql;
    const [rows, sess] = await Promise.all([
      sql`select u.id, u.email, u.name, u.created_at, p.phone, p.city, p.state, p.bank, p.speech_lang from users u left join profiles p on p.user_id=u.id order by u.created_at desc limit 200`,
      sql`select user_id, count(*)::int as n from refresh_tokens where revoked_at is null and used_at is null and expires_at>${now} group by user_id`,
    ]);
    // Migration 002 may be missing in older databases; sign-in history is then unrecorded.
    const hist = await sql`select id, recent_signins from users`.then((r) => new Map(r.map((x) => [x.id, x.recent_signins ?? []])), () => null);
    const n = new Map(sess.map((x) => [x.user_id, x.n]));
    const users = rows.map((u) => ({ ...u, phone: u.phone ?? '', city: u.city ?? '', state: u.state ?? '', bank: u.bank ?? '', speech_lang: u.speech_lang ?? '', sessions: n.get(u.id) ?? 0, recent_signins: hist?.get(u.id) ?? [] }));
    return { users, signins_recorded: !!hist };
  }
  async transaction(keys, fn) {
    await this.ready;
    return this.sql.begin(async (sql) => {
      for (const key of [...new Set(keys)].sort())
        await sql`select pg_advisory_xact_lock(hashtextextended(${key},0))`;
      return fn(new PostgresTransaction(sql));
    });
  }
}
