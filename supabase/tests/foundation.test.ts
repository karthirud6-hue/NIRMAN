import { beforeAll, describe, expect, it } from 'vitest';
import { createBusinessFixture, createTestDb, type TestDb } from './helpers/db';

let db: TestDb;
let A: Awaited<ReturnType<typeof createBusinessFixture>>;
let B: Awaited<ReturnType<typeof createBusinessFixture>>;
let outsider: string;

beforeAll(async () => {
  db = await createTestDb();
  A = await createBusinessFixture(db, 'a');
  B = await createBusinessFixture(db, 'b');
  outsider = await db.createUser('outsider@test.local');
});

const denied = /permission denied|cannot|not authenticated/;

async function memberId(userId: string) {
  const [m] = await db.admin<{ id: string }>(`select id from public.business_members where user_id = $1`, [userId]);
  return m!.id;
}

describe('profiles', () => {
  it('creates a profile for each new auth user', async () => {
    const rows = await db.admin(`select email, full_name from public.profiles where id = $1`, [A.ceo]);
    expect(rows).toEqual([{ email: 'ceo-a@test.local', full_name: 'ceo-a' }]);
  });

  it('lets members see co-members but not users of other businesses', async () => {
    const rows = await db.as<{ id: string }>(A.engineer, `select id from public.profiles`);
    const ids = rows.map((r) => r.id);
    expect(ids).toContain(A.ceo);
    expect(ids).not.toContain(B.ceo);
    expect(ids).not.toContain(outsider);
  });

  it('lets a user update only their own name/phone', async () => {
    await db.as(A.engineer, `update public.profiles set full_name = 'Ravi' where id = $1`, [A.engineer]);
    await db.as(A.engineer, `update public.profiles set full_name = 'Hacked' where id = $1`, [A.ceo]);
    const rows = await db.admin<{ id: string; full_name: string }>(
      `select id, full_name from public.profiles where id in ($1, $2)`, [A.engineer, A.ceo]);
    expect(rows.find((r) => r.id === A.engineer)!.full_name).toBe('Ravi');
    expect(rows.find((r) => r.id === A.ceo)!.full_name).toBe('ceo-a');
  });

  it('rejects updating the email column directly', async () => {
    await expect(db.as(A.engineer, `update public.profiles set email = 'x@y.z' where id = $1`, [A.engineer]))
      .rejects.toThrow(/permission denied/);
  });
});

describe('business isolation', () => {
  it('members see only their own business', async () => {
    const rows = await db.as<{ id: string }>(A.engineer, `select id from public.businesses`);
    expect(rows.map((r) => r.id)).toEqual([A.businessId]);
  });

  it('outsiders and anonymous users see nothing', async () => {
    expect(await db.as(outsider, `select * from public.businesses`)).toEqual([]);
    expect(await db.as(outsider, `select * from public.roles`)).toEqual([]);
    await expect(db.as(null, `select * from public.businesses`)).rejects.toThrow(/permission denied/);
  });

  it('a CEO cannot manage another business by passing its id', async () => {
    await expect(db.as(A.ceo, `select public.add_business_member($1, $2, $3)`,
      [B.businessId, outsider, B.roleId('engineer')])).rejects.toThrow(denied);
    await expect(db.as(A.ceo, `select public.set_role_permissions($1, array['vendors.view'])`,
      [B.roleId('business_role')])).rejects.toThrow(denied);
  });

  it('cannot attach a role from another business', async () => {
    await expect(db.as(A.ceo, `select public.add_business_member($1, $2, $3)`,
      [A.businessId, outsider, B.roleId('engineer')])).rejects.toThrow(/role does not belong/);
  });

  it('end users cannot write tables directly', async () => {
    await expect(db.as(A.ceo, `insert into public.businesses (name) values ('Rogue')`)).rejects.toThrow(/permission denied/);
    await expect(db.as(A.ceo, `update public.business_members set status = 'active'`)).rejects.toThrow(/permission denied/);
    await expect(db.as(A.ceo, `insert into public.role_permissions values ($1, 'roles.manage')`,
      [A.roleId('business_role')])).rejects.toThrow(/permission denied/);
    await expect(db.as(A.ceo, `insert into public.platform_admins values ($1)`, [A.ceo])).rejects.toThrow(/permission denied/);
  });
});

describe('creator / platform admin', () => {
  it('only the platform admin can create businesses', async () => {
    await expect(db.as(A.ceo, `select public.create_business('X', $1)`, [outsider])).rejects.toThrow(denied);
  });

  it('platform admin is not a business member and has no business permissions', async () => {
    expect(await db.as(A.creator, `select * from public.my_permissions($1)`, [A.businessId])).toEqual([]);
  });

  it('platform admin actions are audited and flagged', async () => {
    const rows = await db.admin<{ metadata: { via_platform_admin: boolean } }>(
      `select metadata from public.audit_logs where business_id = $1 and action = 'member.invited' and actor_id = $2`,
      [A.businessId, A.creator]);
    expect(rows[0]!.metadata.via_platform_admin).toBe(true);
  });

  it('am_i_platform_admin reflects identity', async () => {
    expect(await db.as(A.creator, `select public.am_i_platform_admin() v`)).toEqual([{ v: true }]);
    expect(await db.as(A.ceo, `select public.am_i_platform_admin() v`)).toEqual([{ v: false }]);
  });
});

describe('membership management', () => {
  it('engineer cannot invite members or change roles', async () => {
    await expect(db.as(A.engineer, `select public.add_business_member($1, $2, $3)`,
      [A.businessId, outsider, A.roleId('ceo')])).rejects.toThrow(denied);
    await expect(db.as(A.engineer, `select public.change_member_role($1, $2)`,
      [await memberId(A.staff), A.roleId('ceo')])).rejects.toThrow(denied);
  });

  it('nobody can change their own role or status', async () => {
    const m = await memberId(A.ceo);
    await expect(db.as(A.ceo, `select public.change_member_role($1, $2)`, [m, A.roleId('engineer')])).rejects.toThrow(/own role/);
    await expect(db.as(A.ceo, `select public.set_member_status($1, 'deactivated')`, [m])).rejects.toThrow(/own membership/);
  });

  it('the last active CEO cannot be removed, even by the platform admin', async () => {
    const m = await memberId(A.ceo);
    await expect(db.as(A.creator, `select public.set_member_status($1, 'deactivated')`, [m])).rejects.toThrow(/last active CEO/);
    await expect(db.as(A.creator, `select public.change_member_role($1, $2)`, [m, A.roleId('engineer')])).rejects.toThrow(/last active CEO/);
  });

  it('deactivated members lose all access immediately', async () => {
    const tmp = await db.createUser('tmp.a@test.local');
    const [row] = await db.as<{ v: string }>(A.ceo, `select public.add_business_member($1, $2, $3) v`,
      [A.businessId, tmp, A.roleId('engineer')]);
    await db.as(tmp, `select public.accept_invitations()`);
    expect(await db.as(tmp, `select id from public.businesses`)).toHaveLength(1);
    await db.as(A.ceo, `select public.set_member_status($1, 'deactivated')`, [row!.v]);
    expect(await db.as(tmp, `select id from public.businesses`)).toEqual([]);
    expect(await db.as(tmp, `select * from public.my_permissions($1)`, [A.businessId])).toEqual([]);
  });

  it('invited members have no access until they accept', async () => {
    const pending = await db.createUser('pending.a@test.local');
    await db.as(A.ceo, `select public.add_business_member($1, $2, $3)`, [A.businessId, pending, A.roleId('engineer')]);
    expect(await db.as(pending, `select id from public.businesses`)).toEqual([]);
  });

  it('duplicate membership is rejected', async () => {
    await expect(db.as(A.ceo, `select public.add_business_member($1, $2, $3)`,
      [A.businessId, A.engineer, A.roleId('engineer')])).rejects.toThrow(/duplicate key/);
  });
});

describe('customisable role', () => {
  it('starts with no permissions', async () => {
    expect(await db.as(A.staff, `select * from public.my_permissions($1)`, [A.businessId])).toEqual([]);
  });

  it('CEO can grant ordinary permissions, which take effect', async () => {
    await db.as(A.ceo, `select public.set_role_permissions($1, array['vendors.view','reports.view'])`, [A.roleId('business_role')]);
    const rows = await db.as<{ my_permissions: string }>(A.staff, `select * from public.my_permissions($1)`, [A.businessId]);
    expect(rows.map((r) => r.my_permissions).sort()).toEqual(['reports.view', 'vendors.view']);
  });

  it('protected permissions can never be granted to a custom role', async () => {
    for (const p of ['members.manage', 'roles.manage', 'business.manage_settings', 'finance.approve_own']) {
      await expect(db.as(A.ceo, `select public.set_role_permissions($1, array[$2])`, [A.roleId('business_role'), p]))
        .rejects.toThrow(/protected permission/);
    }
  });

  it('system roles are immutable', async () => {
    await expect(db.as(A.ceo, `select public.set_role_permissions($1, array['vendors.view'])`, [A.roleId('engineer')]))
      .rejects.toThrow(/system role/);
    await expect(db.as(A.ceo, `select public.update_custom_role($1, 'Boss', null)`, [A.roleId('ceo')]))
      .rejects.toThrow(/system roles/);
  });

  it('a custom-role holder cannot grant themselves permissions', async () => {
    await expect(db.as(A.staff, `select public.set_role_permissions($1, array['finance.approve'])`, [A.roleId('business_role')]))
      .rejects.toThrow(denied);
  });

  it('rejects unknown permission keys', async () => {
    await expect(db.as(A.ceo, `select public.set_role_permissions($1, array['root.everything'])`, [A.roleId('business_role')]))
      .rejects.toThrow(/unknown permission/);
  });

  it('permission changes are audited with before/after', async () => {
    const rows = await db.as<{ metadata: { to: string[] } }>(A.ceo,
      `select metadata from public.audit_logs where action = 'role.permissions_changed' order by created_at desc limit 1`);
    expect(rows[0]!.metadata.to).toEqual(['reports.view', 'vendors.view']);
  });
});

describe('audit log', () => {
  it('is append-only, even for the database owner', async () => {
    await expect(db.admin(`delete from public.audit_logs`)).rejects.toThrow(/append-only/);
    await expect(db.admin(`update public.audit_logs set action = 'x'`)).rejects.toThrow(/append-only/);
  });

  it('is visible to CEO but not to engineers or other businesses', async () => {
    expect((await db.as(A.ceo, `select id from public.audit_logs`)).length).toBeGreaterThan(0);
    expect(await db.as(A.engineer, `select id from public.audit_logs`)).toEqual([]);
    const crossRows = await db.as<{ business_id: string }>(B.ceo, `select business_id from public.audit_logs`);
    expect(crossRows.every((r) => r.business_id === B.businessId)).toBe(true);
  });
});

describe('business settings', () => {
  it('CEO can update; engineer cannot; invalid GSTIN rejected', async () => {
    await db.as(A.ceo, `select public.update_business($1, 'Acme Builders', null, null, null, null)`, [A.businessId]);
    await expect(db.as(A.engineer, `select public.update_business($1, 'X', null, null, null, null)`, [A.businessId])).rejects.toThrow(denied);
    await expect(db.as(A.ceo, `select public.update_business($1, 'Acme', null, null, null, 'NOT-A-GSTIN')`, [A.businessId]))
      .rejects.toThrow(/check constraint/);
  });
});
