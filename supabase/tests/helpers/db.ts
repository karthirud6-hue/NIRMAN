import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..', '..', 'migrations');

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;

/** Fresh Postgres with the Supabase stub and every migration applied. */
export async function createTestDb() {
  const pg = new PGlite();
  await pg.exec(readFileSync(join(here, 'supabase_stub.sql'), 'utf8'));
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    await pg.exec(readFileSync(join(migrationsDir, file), 'utf8'));
  }

  /** Runs as superuser (like a migration / service role). */
  async function admin<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    return (await pg.query<T>(sql, params)).rows;
  }

  /** Runs a query as an authenticated end user, with RLS applied. */
  async function as<T = Record<string, unknown>>(userId: string | null, sql: string, params: unknown[] = []) {
    await pg.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId ?? '']);
    await pg.exec(userId ? 'set role authenticated' : 'set role anon');
    try {
      return (await pg.query<T>(sql, params)).rows;
    } finally {
      await pg.exec('reset role');
      await pg.query(`select set_config('request.jwt.claim.sub', '', false)`);
    }
  }

  async function createUser(email: string, fullName = email.split('@')[0] ?? '') {
    const [row] = await admin<{ id: string }>(
      `insert into auth.users (email, raw_user_meta_data) values ($1, jsonb_build_object('full_name', $2::text)) returning id`,
      [email, fullName],
    );
    return row!.id;
  }

  return { pg, admin, as, createUser };
}

/** Builds a business with a CEO, an engineer and a custom-role member, all active. */
export async function createBusinessFixture(db: TestDb, label: string) {
  const creator = await ensureCreator(db);
  const ceo = await db.createUser(`ceo-${label}@test.local`);
  const engineer = await db.createUser(`eng-${label}@test.local`);
  const staff = await db.createUser(`staff-${label}@test.local`);
  const [{ create_business: businessId }] = (await db.as<{ create_business: string }>(
    creator,
    `select public.create_business($1, $2)`,
    [`Business ${label}`, ceo],
  )) as [{ create_business: string }];
  await db.as(ceo, `select public.accept_invitations()`);

  const roles = await db.admin<{ id: string; key: string }>(`select id, key from public.roles where business_id = $1`, [businessId]);
  const roleId = (key: string) => roles.find((r) => r.key === key)!.id;

  await db.as(ceo, `select public.add_business_member($1, $2, $3)`, [businessId, engineer, roleId('engineer')]);
  await db.as(ceo, `select public.add_business_member($1, $2, $3)`, [businessId, staff, roleId('business_role')]);
  await db.as(engineer, `select public.accept_invitations()`);
  await db.as(staff, `select public.accept_invitations()`);

  return { businessId, creator, ceo, engineer, staff, roleId };
}


const creatorDbs = new WeakMap<object, string>();
export async function ensureCreator(db: TestDb) {
  const existing = creatorDbs.get(db.pg);
  if (existing) return existing;
  const creatorId = await db.createUser('creator@test.local', 'Platform Creator');
  await db.admin(`insert into public.platform_admins (user_id) values ($1)`, [creatorId]);
  creatorDbs.set(db.pg, creatorId);
  return creatorId;
}
