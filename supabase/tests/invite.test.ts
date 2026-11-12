import { beforeAll, describe, expect, it } from 'vitest';
import { createBusinessFixture, createTestDb, type TestDb } from './helpers/db';

let db: TestDb;
let A: Awaited<ReturnType<typeof createBusinessFixture>>;
let B: Awaited<ReturnType<typeof createBusinessFixture>>;

beforeAll(async () => {
  db = await createTestDb();
  A = await createBusinessFixture(db, 'a');
  B = await createBusinessFixture(db, 'b');
});

describe('authorize_member_invite', () => {
  it('allows the CEO and the platform admin', async () => {
    await expect(db.as(A.ceo, `select public.authorize_member_invite($1)`, [A.businessId])).resolves.toBeDefined();
    await expect(db.as(A.creator, `select public.authorize_member_invite($1)`, [A.businessId])).resolves.toBeDefined();
  });

  it('denies engineers, custom roles without permission, other businesses and anonymous users', async () => {
    await expect(db.as(A.engineer, `select public.authorize_member_invite($1)`, [A.businessId])).rejects.toThrow(/permission denied/);
    await expect(db.as(A.staff, `select public.authorize_member_invite($1)`, [A.businessId])).rejects.toThrow(/permission denied/);
    await expect(db.as(B.ceo, `select public.authorize_member_invite($1)`, [A.businessId])).rejects.toThrow(/permission denied/);
    await expect(db.as(null, `select public.authorize_member_invite($1)`, [A.businessId])).rejects.toThrow(/permission denied/);
  });

  it('rate-limits a user to 20 invitations per hour', async () => {
    for (let i = 0; i < 20; i++) {
      const u = await db.createUser(`bulk${i}@test.local`);
      await db.as(B.ceo, `select public.add_business_member($1, $2, $3)`, [B.businessId, u, B.roleId('engineer')]);
    }
    await expect(db.as(B.ceo, `select public.authorize_member_invite($1)`, [B.businessId])).rejects.toThrow(/rate limit/);
    // Other users are unaffected.
    await expect(db.as(A.ceo, `select public.authorize_member_invite($1)`, [A.businessId])).resolves.toBeDefined();
  });
});
