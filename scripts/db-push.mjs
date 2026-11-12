// Applies pending migrations in supabase/migrations to the database in SUPABASE_DB_URL.
// Usage: npm run db:push [-- --dry-run]
import { spawnSync } from 'node:child_process';

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error('SUPABASE_DB_URL is not set in .env.local');
  process.exit(1);
}
const extra = process.argv.slice(2);
const result = spawnSync('npx', ['supabase', 'db', 'push', '--remote', `"${url}"`, ...(extra.includes('--dry-run') ? ['--dry-run'] : ['--yes'])], {
  shell: true,
  encoding: 'utf8',
});
const redact = (s) => (s ?? '').replace(/postgres(ql)?:\/\/\S+/g, '<db-url>');
process.stdout.write(redact(result.stdout));
process.stderr.write(redact(result.stderr).replace(/.*DEP0190.*\n?|.*trace-deprecation.*\n?/g, ''));
process.exit(result.status ?? 1);
