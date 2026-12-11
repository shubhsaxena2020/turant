import { readdir, readFile } from 'node:fs/promises';
import postgres from 'postgres';
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL before running migrations.');
const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice() {} });
const dir = new URL('../db/migrations/', import.meta.url);
try {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(481930)`;
    await tx`create table if not exists schema_migrations (name text primary key)`;
    for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
      if ((await tx`select 1 from schema_migrations where name = ${name}`).length) continue;
      await tx.unsafe(await readFile(new URL(name, dir), 'utf8'));
      await tx`insert into schema_migrations values (${name})`;
      console.log('Applied', name);
    }
  });
} catch {
  console.error('Migration failed. Check database access and schema.');
  process.exitCode = 1;
} finally {
  await sql.end();
}
