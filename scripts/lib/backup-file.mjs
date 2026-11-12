// Shared helpers for backup files: optional passphrase encryption and the Supabase CLI wrapper.
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const MAGIC = Buffer.from('NIRMANBK1');

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

/** AES-256-GCM with a scrypt-derived key. Layout: MAGIC | salt(16) | iv(12) | tag(16) | ciphertext. */
export function encrypt(plain, passphrase) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = scryptSync(passphrase, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body]);
}

export function decrypt(buf, passphrase) {
  if (!buf.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('Not a Nirman encrypted backup');
  let o = MAGIC.length;
  const salt = buf.subarray(o, (o += 16));
  const iv = buf.subarray(o, (o += 12));
  const tag = buf.subarray(o, (o += 16));
  const key = scryptSync(passphrase, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(buf.subarray(o)), decipher.final()]);
  } catch {
    throw new Error('Wrong passphrase, or the backup file is damaged');
  }
}

export const redact = (s) => (s ?? '').replace(/postgres(ql)?:\/\/\S+/g, '<db-url>');

/** Runs one SQL statement read-only against SUPABASE_DB_URL via the Supabase CLI; returns rows. */
export function readOnlyQuery(url, sql) {
  const dir = mkdtempSync(join(tmpdir(), 'nirman-q-'));
  const file = join(dir, 'q.sql');
  writeFileSync(file, sql);
  try {
    const r = spawnSync(
      'npx',
      ['supabase', 'db', 'query', '--read-only', '-o', 'json', '--remote', `"${url}"`, '--file', `"${file}"`],
      { shell: true, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 },
    );
    if (r.status !== 0) throw new Error(`Query failed: ${redact(r.stderr).split('\n').filter((l) => !/DEP0190|trace-deprecation/.test(l)).join('\n').trim()}`);
    const start = r.stdout.indexOf('{');
    return JSON.parse(r.stdout.slice(start)).rows;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** All file paths under dir (recursive). */
export function listFiles(dir) {
  let out = [];
  let entries = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const p = join(dir, name);
    out = statSync(p).isDirectory() ? out.concat(listFiles(p)) : out.concat(p);
  }
  return out;
}

/** Copies the private bucket to dir with the Supabase CLI (uses the CLI login). Returns an error message or null. */
export function copyStorageFiles(projectRef, dir) {
  if (!/^[a-z0-9]{20}$/.test(projectRef ?? '')) return 'could not read the project ref from SUPABASE_DB_URL';
  const r = spawnSync(
    'npx',
    ['supabase', 'storage', 'cp', '-r', 'ss:///business-files', `"${dir}"`, `--remote=${projectRef}`, '--experimental', '-j', '4'],
    { shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  if (r.status === 0) return null;
  const msg = redact(`${r.stdout ?? ''}\n${r.stderr ?? ''}`).split('\n').filter((x) => x.trim() && !/DEP0190|trace-deprecation/.test(x)).slice(-3).join(' ');
  return /AccessToken|log ?in|access token|unauthori[sz]ed/i.test(msg) ? 'not logged in to the Supabase CLI (run `npx supabase login`)' : msg || 'storage copy failed';
}
