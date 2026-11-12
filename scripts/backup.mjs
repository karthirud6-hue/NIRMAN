// Logical backup of the business data: every public table in ONE read-only statement (one consistent
// snapshot), plus row counts, exact money totals and the list of stored files for reconciliation.
//
// Usage: npm run db:backup
//   Needs SUPABASE_DB_URL in .env.local. If BACKUP_PASSPHRASE is set, the file is encrypted
//   (AES-256-GCM) and safe to copy to Google Drive or a pen drive. Keep the passphrase somewhere else.
//
// Money stays exact: Postgres renders numeric values into the JSON text, and this script never
// converts table data to JavaScript numbers; it writes the text exactly as received.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { copyStorageFiles, encrypt, listFiles, readOnlyQuery, sha256 } from './lib/backup-file.mjs';

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error('SUPABASE_DB_URL is missing from .env.local');
  process.exit(1);
}
const passphrase = process.env.BACKUP_PASSPHRASE ?? '';
if (passphrase && passphrase.length < 12) {
  console.error('BACKUP_PASSPHRASE must be at least 12 characters.');
  process.exit(1);
}

const ident = (s) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`Unexpected identifier: ${s}`);
  return `"${s}"`;
};

const tables = readOnlyQuery(
  url,
  `select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`,
).map((r) => r.table_name);
const numericCols = readOnlyQuery(
  url,
  `select table_name, column_name from information_schema.columns
   where table_schema = 'public' and data_type = 'numeric' order by 1, 2`,
);

const sql = `select json_build_object(
  'format', 'nirman-backup-v1',
  'taken_at', now(),
  'schema_version', (select max(version) from supabase_migrations.schema_migrations),
  'tables', json_build_object(${tables.map((t) => `'${t}', (select coalesce(json_agg(t), '[]'::json) from public.${ident(t)} t)`).join(',\n    ')}),
  'counts', json_build_object(${tables.map((t) => `'${t}', (select count(*) from public.${ident(t)})`).join(', ')}),
  'sums', json_build_object(${numericCols
    .map((c) => `'${c.table_name}.${c.column_name}', (select coalesce(sum(${ident(c.column_name)}), 0)::text from public.${ident(c.table_name)})`)
    .join(', ')}),
  'storage_objects', (select coalesce(json_agg(json_build_object(
      'name', name, 'size', metadata->>'size', 'mimetype', metadata->>'mimetype', 'created_at', created_at) order by name), '[]'::json)
    from storage.objects where bucket_id = 'business-files')
)::text as snapshot`;

const [row] = readOnlyQuery(url, sql);
const text = row.snapshot;
const meta = JSON.parse(text); // only counts/sums (strings and small integers) are read from this

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dir = join('backups', stamp);
mkdirSync(dir, { recursive: true });
const body = Buffer.from(text, 'utf8');
const file = passphrase ? 'snapshot.json.enc' : 'snapshot.json';
writeFileSync(join(dir, file), passphrase ? encrypt(body, passphrase) : body);

// Photos and PDFs. The free plan has no Supabase backups, so the files must be copied too.
// Needs `npx supabase login` once on this computer.
const expected = meta.storage_objects;
let files = { copied: 0, expected: expected.length, missing: [], error: null };
if (expected.length > 0) {
  const ref = new URL(url).username.split('.')[1];
  const filesDir = join(dir, 'files');
  const err = copyStorageFiles(ref, filesDir);
  if (err) {
    files.error = err;
  } else {
    const got = new Map(listFiles(filesDir).map((p) => [p.split(/[\\/]/).pop(), p]));
    for (const o of expected) {
      const p = got.get(o.name.split('/').pop());
      const data = p && readFileSync(p);
      if (!data || String(data.length) !== String(o.size)) {
        files.missing.push(o.name);
        continue;
      }
      if (passphrase) {
        writeFileSync(p + '.enc', encrypt(data, passphrase));
        rmSync(p);
      }
      files.copied++;
    }
  }
}

writeFileSync(
  join(dir, 'manifest.json'),
  JSON.stringify(
    {
      format: meta.format,
      taken_at: meta.taken_at,
      schema_version: meta.schema_version,
      file,
      encrypted: !!passphrase,
      snapshot_sha256: sha256(body),
      counts: meta.counts,
      sums: meta.sums,
      storage_objects: meta.storage_objects,
      files,
    },
    null,
    2,
  ),
);

console.log(`Backup written to ${dir}${passphrase ? ' (encrypted)' : ''}`);
console.log(`Schema version ${meta.schema_version}; ${tables.length} tables; ${meta.storage_objects.length} stored files listed.`);
for (const [t, n] of Object.entries(meta.counts)) console.log(`  ${t.padEnd(18)} ${n}`);
if (!passphrase) {
  console.warn('\nWARNING: not encrypted. It contains business finances and emails. Set BACKUP_PASSPHRASE in .env.local to encrypt.');
}
if (files.error) {
  console.warn(`\nFILES NOT COPIED: ${files.error}`);
  console.warn('The database part of this backup is complete. To include photos and PDFs, run `npx supabase login` once, then back up again.');
  process.exitCode = 2;
} else if (files.missing.length > 0) {
  console.warn(`\nFILES INCOMPLETE: ${files.missing.length} of ${files.expected} missing or wrong size. Run the backup again.`);
  process.exitCode = 2;
} else {
  console.log(`Files: ${files.copied} of ${files.expected} copied${passphrase ? ' (encrypted)' : ''}.`);
}
