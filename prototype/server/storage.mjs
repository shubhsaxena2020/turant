import postgres from 'postgres';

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
  invalidate(id, now) {
    this.user(id).token_version++;
    for (const t of this.tokens.values()) if (t.user_id === id) t.revoked_at = now;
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
  }
  transaction(keys, fn) {
    return this.sql.begin(async (sql) => {
      for (const key of [...new Set(keys)].sort())
        await sql`select pg_advisory_xact_lock(hashtextextended(${key},0))`;
      return fn(new PostgresTransaction(sql));
    });
  }
}
