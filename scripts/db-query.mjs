// Runs a SQL query in a read-only transaction against SUPABASE_DB_URL via the Supabase CLI.
// Usage: npm run db:query -- "select ..."
import { spawnSync } from 'node:child_process';

const url = process.env.SUPABASE_DB_URL;
const sql = process.argv.slice(2).join(' ');
if (!url || !sql) {
  console.error('Usage: npm run db:query -- "select ..." (needs SUPABASE_DB_URL in .env.local)');
  process.exit(1);
}
const r = spawnSync('npx', ['supabase', 'db', 'query', '--read-only', '--remote', `"${url}"`, JSON.stringify(sql)], {
  shell: true,
  encoding: 'utf8',
});
const redact = (s) => (s ?? '').replace(/postgres(ql)?:\/\/\S+/g, '<db-url>');
process.stdout.write(redact(r.stdout));
process.stderr.write(redact(r.stderr).replace(/.*(DEP0190|trace-deprecation).*\n?/g, ''));
process.exit(r.status ?? 1);
