// Regenerates src/lib/database.types.ts from the database in SUPABASE_DB_URL.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error('SUPABASE_DB_URL is not set in .env.local');
  process.exit(1);
}
const r = spawnSync('npx', ['supabase', 'gen', 'types', 'typescript', '--remote', `"${url}"`, '--schema', 'public'], {
  shell: true,
  encoding: 'utf8',
});
if (r.status !== 0 || !r.stdout.includes('export type Database')) {
  console.error((r.stderr ?? '').replace(/postgres(ql)?:\/\/\S+/g, '<db-url>'));
  process.exit(1);
}
writeFileSync('src/lib/database.types.ts', r.stdout);
console.log('Wrote src/lib/database.types.ts');
