import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBusinessFixture, createTestDb, ensureCreator, type TestDb } from './helpers/db';

let db: TestDb;
let A: Awaited<ReturnType<typeof createBusinessFixture>>;
let B: Awaited<ReturnType<typeof createBusinessFixture>>;
let creator: string;
let projA: string;

const denied = /permission denied/;
const one = async <T>(p: Promise<T[]>) => (await p)[0]!;

beforeAll(async () => {
  db = await createTestDb();
  A = await createBusinessFixture(db, 'a');
  B = await createBusinessFixture(db, 'b');
  creator = await ensureCreator(db);
  projA = (await one(db.as<{ id: string }>(A.ceo, `select public.create_project($1, 'Site A') id`, [A.businessId]))).id;
  await db.as(A.ceo, `select public.add_project_member($1, $2)`, [projA, A.engineer]);
  await db.as(A.engineer, `select public.create_expense($1, 'material', 100.50, current_date, 'Cement', $2::uuid)`, [projA, randomUUID()]);
});

const visibleBusinesses = (u: string) => db.as<{ id: string }>(u, `select id from public.businesses`);

describe('demo flag', () => {
  it('only the Creator can change it, with a reason, and it is audited', async () => {
    await expect(db.as(A.ceo, `select public.set_business_demo($1, true, 'testing')`, [A.businessId])).rejects.toThrow(denied);
    await expect(db.as(creator, `select public.set_business_demo($1, true, '')`, [A.businessId])).rejects.toThrow(/reason/);
    await db.as(creator, `select public.set_business_demo($1, true, 'sample workspace')`, [A.businessId]);
    await db.as(creator, `select public.set_business_demo($1, false, 'this is the real business')`, [A.businessId]);
    const [b] = await db.admin<{ is_demo: boolean }>(`select is_demo from public.businesses where id = $1`, [A.businessId]);
    expect(b!.is_demo).toBe(false);
    const audits = await db.admin<{ metadata: { from: boolean; to: boolean; reason: string } }>(
      `select metadata from public.audit_logs where business_id = $1 and action = 'business.demo_flag_changed' order by created_at, id`,
      [A.businessId],
    );
    expect(audits.map((a) => a.metadata.to)).toEqual([true, false]);
    expect(audits[1]!.metadata.reason).toBe('this is the real business');
  });

  it('cannot be changed by direct table writes', async () => {
    await db.as(A.ceo, `update public.businesses set is_demo = true where id = $1`, [A.businessId]).catch(() => {});
    const [b] = await db.admin<{ is_demo: boolean }>(`select is_demo from public.businesses where id = $1`, [A.businessId]);
    expect(b!.is_demo).toBe(false);
  });
});

describe('archive', () => {
  it('needs a reason; engineers and other businesses cannot archive', async () => {
    await expect(db.as(A.ceo, `select public.set_business_archived($1, true, ' ')`, [A.businessId])).rejects.toThrow(/reason/);
    await expect(db.as(A.engineer, `select public.set_business_archived($1, true, 'nope')`, [A.businessId])).rejects.toThrow(denied);
    await expect(db.as(B.ceo, `select public.set_business_archived($1, true, 'nope')`, [A.businessId])).rejects.toThrow(denied);
    await expect(db.as(null, `select public.set_business_archived($1, true, 'nope')`, [A.businessId])).rejects.toThrow();
  });

  it('archived business disappears and locks every member out of data, files and actions', async () => {
    expect((await visibleBusinesses(A.engineer)).map((r) => r.id)).toContain(A.businessId);
    await db.as(creator, `select public.set_business_archived($1, true, 'test business, not real')`, [A.businessId]);

    for (const u of [A.ceo, A.engineer, A.staff]) {
      expect((await visibleBusinesses(u)).map((r) => r.id)).not.toContain(A.businessId);
      expect(await db.as(u, `select id from public.projects where business_id = $1`, [A.businessId])).toEqual([]);
      expect(await db.as(u, `select id from public.financial_entries where business_id = $1`, [A.businessId])).toEqual([]);
      expect(await db.as(u, `select * from public.my_permissions($1)`, [A.businessId])).toEqual([]);
    }
    await expect(db.as(A.ceo, `select public.create_project($1, 'New')`, [A.businessId])).rejects.toThrow(denied);
    await expect(
      db.as(A.engineer, `select public.create_expense($1, 'material', 5, current_date, 'x', $2::uuid)`, [projA, randomUUID()]),
    ).rejects.toThrow(denied);
    await expect(db.as(A.ceo, `select public.project_financial_summaries($1)`, [A.businessId])).rejects.toThrow(denied);
    // The CEO cannot restore it themselves (they hold no permissions in an archived business).
    await expect(db.as(A.ceo, `select public.set_business_archived($1, false, 'undo')`, [A.businessId])).rejects.toThrow(denied);
  });

  it('keeps all data, leaves other businesses untouched, and is audited', async () => {
    const [{ n }] = (await db.admin<{ n: number }>(`select count(*)::int n from public.financial_entries where business_id = $1`, [
      A.businessId,
    ])) as [{ n: number }];
    expect(n).toBe(1);
    expect((await visibleBusinesses(B.ceo)).map((r) => r.id)).toEqual([B.businessId]);
    expect((await visibleBusinesses(creator)).map((r) => r.id)).toContain(A.businessId);
    const [a] = await db.admin<{ actor_id: string; metadata: { reason: string } }>(
      `select actor_id, metadata from public.audit_logs where business_id = $1 and action = 'business.archived'`,
      [A.businessId],
    );
    expect(a!.actor_id).toBe(creator);
    expect(a!.metadata.reason).toBe('test business, not real');
  });

  it('only the Creator restores; access comes back', async () => {
    await db.as(creator, `select public.set_business_archived($1, false, 'archived by mistake')`, [A.businessId]);
    expect((await visibleBusinesses(A.engineer)).map((r) => r.id)).toContain(A.businessId);
    expect(await db.as(A.engineer, `select id from public.financial_entries where business_id = $1`, [A.businessId])).toHaveLength(1);
    await expect(db.as(creator, `select public.set_business_archived($1, false, 'again')`, [A.businessId])).rejects.toThrow(/not archived/);
  });

  it('a CEO can archive their own business', async () => {
    await db.as(B.ceo, `select public.set_business_archived($1, true, 'closing this business')`, [B.businessId]);
    expect(await visibleBusinesses(B.ceo)).toEqual([]);
    await db.as(creator, `select public.set_business_archived($1, false, 'reopen')`, [B.businessId]);
  });
});
