// Restore drill: loads a backup into a brand-new Postgres (PGlite) that has only our migrations,
// then proves the restore is complete and consistent:
//   1. the schema version in the backup matches the migrations in this repo,
//   2. every row count matches the snapshot,
//   3. every money total (each numeric column) matches to the paisa,
//   4. every foreign key resolves (no orphans) and every CHECK/UNIQUE constraint held during load.
//
// Usage: npm run db:restore-drill -- backups/<stamp>
//   Encrypted backups need BACKUP_PASSPHRASE.
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decrypt, listFiles, sha256 } from './lib/backup-file.mjs';

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: npm run db:restore-drill -- backups/<stamp>');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
let body = readFileSync(join(dir, manifest.file));
if (manifest.encrypted) {
  if (!process.env.BACKUP_PASSPHRASE) throw new Error('This backup is encrypted: set BACKUP_PASSPHRASE');
  body = decrypt(body, process.env.BACKUP_PASSPHRASE);
}
const failures = [];
const check = (ok, msg) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures.push(msg);
};

check(sha256(body) === manifest.snapshot_sha256, 'snapshot checksum matches manifest');
const text = body.toString('utf8');
const snap = JSON.parse(text); // used only for table names, counts and sums; rows are loaded by Postgres from the text

const migrations = readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort();
const latest = migrations.at(-1).split('_')[0];
check(latest === snap.schema_version, `schema version ${snap.schema_version} matches repo migrations (${latest})`);

const pg = new PGlite();
await pg.exec(readFileSync('supabase/tests/helpers/supabase_stub.sql', 'utf8'));
for (const f of migrations) await pg.exec(readFileSync(join('supabase/migrations', f), 'utf8'));

const tables = Object.keys(snap.tables);
const q = (t) => `public."${t.replace(/"/g, '')}"`;
await pg.query('create temp table _snap (j json)');
await pg.query('insert into _snap values ($1::json)', [text]);
// Remove rows the migrations seed (e.g. the permission catalogue); the backup holds the real ones.
await pg.exec(`truncate ${tables.map(q).join(', ')} cascade`);
// Replica mode skips triggers and FK checks during the bulk load (CHECK, NOT NULL and UNIQUE still apply);
// FKs are verified explicitly afterwards.
await pg.exec(`set session_replication_role = replica`);
for (const t of tables) {
  await pg.query(`insert into ${q(t)} select * from json_populate_recordset(null::${q(t)}, (select j->'tables'->$1 from _snap))`, [t]);
}
await pg.exec(`set session_replication_role = origin`);

for (const t of tables) {
  const [{ n }] = (await pg.query(`select count(*)::int n from ${q(t)}`)).rows;
  check(n === Number(snap.counts[t]), `${t}: ${n} rows (expected ${snap.counts[t]})`);
}
for (const [key, expected] of Object.entries(snap.sums)) {
  const [t, c] = key.split('.');
  const [{ s }] = (await pg.query(`select coalesce(sum("${c}"), 0)::text s from ${q(t)}`)).rows;
  check(s === expected, `sum ${key} = ${s} (expected ${expected})`);
}

const fks = (
  await pg.query(`
    select c.conname, c.conrelid::regclass::text child, c.confrelid::regclass::text parent, n2.nspname parent_schema,
      (select array_agg(a.attname order by k.i) from unnest(c.conkey) with ordinality k(n, i) join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.n) child_cols,
      (select array_agg(a.attname order by k.i) from unnest(c.confkey) with ordinality k(n, i) join pg_attribute a on a.attrelid = c.confrelid and a.attnum = k.n) parent_cols
    from pg_constraint c
    join pg_namespace n on n.oid = c.connamespace
    join pg_class p on p.oid = c.confrelid join pg_namespace n2 on n2.oid = p.relnamespace
    where c.contype = 'f' and n.nspname = 'public'`)
).rows;
let fkChecked = 0;
for (const fk of fks) {
  if (fk.parent_schema !== 'public') continue; // auth.users is restored by Supabase itself, not by this file
  const notNull = fk.child_cols.map((c) => `ch."${c}" is not null`).join(' and ');
  const join = fk.child_cols.map((c, i) => `pa."${fk.parent_cols[i]}" = ch."${c}"`).join(' and ');
  const [{ n }] = (
    await pg.query(`select count(*)::int n from ${fk.child} ch where ${notNull} and not exists (select 1 from ${fk.parent} pa where ${join})`)
  ).rows;
  fkChecked++;
  if (n > 0) check(false, `${fk.conname}: ${n} orphan rows`);
}
check(true, `${fkChecked} foreign keys checked`);

// Photos and PDFs: every file the database knew about must be in the backup, with the exact size.
if (Array.isArray(manifest.storage_objects) && manifest.storage_objects.length > 0) {
  const have = new Map(listFiles(join(dir, 'files')).map((p) => [p.split(/[\\/]/).pop().replace(/\.enc$/, ''), p]));
  let ok = 0;
  const bad = [];
  for (const o of manifest.storage_objects) {
    const p = have.get(o.name.split('/').pop());
    let data = p ? readFileSync(p) : null;
    if (data && p.endsWith('.enc')) data = decrypt(data, process.env.BACKUP_PASSPHRASE ?? '');
    if (data && String(data.length) === String(o.size)) ok++;
    else bad.push(o.name);
  }
  check(bad.length === 0, `files: ${ok} of ${manifest.storage_objects.length} present with the right size`);
  if (bad.length > 0 && manifest.files?.error) console.log(`      (backup note: ${manifest.files.error})`);
}

console.log(`\n${failures.length === 0 ? 'RESTORE DRILL PASSED' : `RESTORE DRILL FAILED (${failures.length})`}: backup taken ${snap.taken_at}`);
process.exit(failures.length === 0 ? 0 : 1);
