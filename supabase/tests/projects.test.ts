import { beforeAll, describe, expect, it } from 'vitest';
import { createBusinessFixture, createTestDb, type TestDb } from './helpers/db';

let db: TestDb;
let A: Awaited<ReturnType<typeof createBusinessFixture>>;
let B: Awaited<ReturnType<typeof createBusinessFixture>>;
let assignedProject: string;
let otherProject: string;
let bProject: string;
let engineer2: string;

const denied = /permission denied/;

async function createProject(as: string, businessId: string, name: string, budget: string | null = null) {
  const [row] = await db.as<{ id: string }>(as, `select public.create_project($1, $2, p_budget => $3::numeric) id`, [businessId, name, budget]);
  return row!.id;
}

beforeAll(async () => {
  db = await createTestDb();
  A = await createBusinessFixture(db, 'a');
  B = await createBusinessFixture(db, 'b');
  engineer2 = await db.createUser('eng2-a@test.local');
  await db.as(A.ceo, `select public.add_business_member($1, $2, $3)`, [A.businessId, engineer2, A.roleId('engineer')]);
  await db.as(engineer2, `select public.accept_invitations()`);

  assignedProject = await createProject(A.ceo, A.businessId, 'Shivalik Heights', '6500000.00');
  otherProject = await createProject(A.ceo, A.businessId, 'Green Valley', '4200000');
  bProject = await createProject(B.ceo, B.businessId, 'B Tower', '100');
  await db.as(A.ceo, `select public.add_project_member($1, $2)`, [assignedProject, A.engineer]);
});

describe('project visibility', () => {
  it('CEO sees all projects in their business only', async () => {
    const rows = await db.as<{ id: string }>(A.ceo, `select id from public.projects order by name`);
    expect(rows.map((r) => r.id).sort()).toEqual([assignedProject, otherProject].sort());
  });

  it('engineer sees only assigned projects', async () => {
    expect(await db.as(A.engineer, `select id from public.projects`)).toEqual([{ id: assignedProject }]);
    expect(await db.as(engineer2, `select id from public.projects`)).toEqual([]);
  });

  it('cannot see another business project by id', async () => {
    expect(await db.as(A.ceo, `select id from public.projects where id = $1`, [bProject])).toEqual([]);
    expect(await db.as(A.ceo, `select * from public.project_members where project_id = $1`, [bProject])).toEqual([]);
  });

  it('a deactivated engineer loses project access even while still assigned', async () => {
    const [m] = await db.admin<{ id: string }>(`select id from public.business_members where user_id = $1`, [A.engineer]);
    await db.as(A.ceo, `select public.set_member_status($1, 'deactivated')`, [m!.id]);
    expect(await db.as(A.engineer, `select id from public.projects`)).toEqual([]);
    await db.as(A.ceo, `select public.set_member_status($1, 'active')`, [m!.id]);
    expect(await db.as(A.engineer, `select id from public.projects`)).toEqual([{ id: assignedProject }]);
  });

  it('custom role with projects.view_all sees all projects', async () => {
    await db.as(A.ceo, `select public.set_role_permissions($1, array['projects.view_all'])`, [A.roleId('business_role')]);
    expect(await db.as(A.staff, `select id from public.projects`)).toHaveLength(2);
    await db.as(A.ceo, `select public.set_role_permissions($1, array[]::text[])`, [A.roleId('business_role')]);
    expect(await db.as(A.staff, `select id from public.projects`)).toEqual([]);
  });
});

describe('budgets', () => {
  it('are stored exactly and visible to the CEO', async () => {
    const rows = await db.as<{ amount: string }>(A.ceo, `select amount::text from public.project_budgets where project_id = $1`, [assignedProject]);
    expect(rows).toEqual([{ amount: '6500000.00' }]);
  });

  it('are hidden from an assigned engineer', async () => {
    expect(await db.as(A.engineer, `select * from public.project_budgets`)).toEqual([]);
  });

  it('cannot be changed by an engineer or by another business', async () => {
    await expect(db.as(A.engineer, `select public.set_project_budget($1, 1)`, [assignedProject])).rejects.toThrow(denied);
    await expect(db.as(B.ceo, `select public.set_project_budget($1, 1)`, [assignedProject])).rejects.toThrow(denied);
  });

  it('rejects negative, over-precise and absurd amounts', async () => {
    for (const bad of ['-1', '10.555', '1000000000000']) {
      await expect(db.as(A.ceo, `select public.set_project_budget($1, $2::numeric)`, [assignedProject, bad])).rejects.toThrow(/invalid amount/);
    }
  });

  it('records old and new values in the audit log', async () => {
    await db.as(A.ceo, `select public.set_project_budget($1, 7000000.50)`, [assignedProject]);
    const [log] = await db.as<{ metadata: { from: number; to: number } }>(A.ceo,
      `select metadata from public.audit_logs where action = 'project.budget_changed' and entity_id = $1`, [assignedProject]);
    expect(log!.metadata).toEqual({ from: 6500000, to: 7000000.5 });
  });

  it('creating a project with a budget requires finance.manage_budget', async () => {
    await db.as(A.ceo, `select public.set_role_permissions($1, array['projects.create'])`, [A.roleId('business_role')]);
    await expect(createProject(A.staff, A.businessId, 'Staff project', '100')).rejects.toThrow(denied);
    const id = await createProject(A.staff, A.businessId, 'Staff project');
    expect(id).toBeTruthy();
    await db.as(A.ceo, `select public.set_role_permissions($1, array[]::text[])`, [A.roleId('business_role')]);
  });
});

describe('project changes', () => {
  it('engineers cannot create, edit or archive projects', async () => {
    await expect(createProject(A.engineer, A.businessId, 'Rogue')).rejects.toThrow(denied);
    await expect(db.as(A.engineer, `select public.update_project($1, 'X', null, null, null, null, null, 'active')`, [assignedProject])).rejects.toThrow(denied);
    await expect(db.as(A.engineer, `select public.set_project_archived($1, true)`, [assignedProject])).rejects.toThrow(denied);
  });

  it('cannot write project tables directly', async () => {
    await expect(db.as(A.ceo, `update public.projects set name = 'x'`)).rejects.toThrow(denied);
    await expect(db.as(A.ceo, `delete from public.projects`)).rejects.toThrow(denied);
    await expect(db.as(A.ceo, `insert into public.project_members (project_id, business_id, user_id) values ($1, $2, $3)`,
      [otherProject, A.businessId, A.engineer])).rejects.toThrow(denied);
  });

  it('validates dates and status', async () => {
    await expect(db.as(A.ceo, `select public.update_project($1, 'Shivalik', null, null, null, '2026-12-01', '2026-01-01', 'active')`, [assignedProject]))
      .rejects.toThrow(/check constraint/);
    await expect(db.as(A.ceo, `select public.update_project($1, 'Shivalik', null, null, null, null, null, 'demolished')`, [assignedProject]))
      .rejects.toThrow(/check constraint/);
  });

  it('archives, blocks edits while archived, and restores', async () => {
    await db.as(A.ceo, `select public.set_project_archived($1, true)`, [otherProject]);
    await expect(db.as(A.ceo, `select public.update_project($1, 'GV', null, null, null, null, null, 'active')`, [otherProject]))
      .rejects.toThrow(/archived/);
    await db.as(A.ceo, `select public.set_project_archived($1, false)`, [otherProject]);
    const [p] = await db.as<{ status: string }>(A.ceo, `select status from public.projects where id = $1`, [otherProject]);
    expect(p!.status).toBe('on_hold');
  });

  it('records which fields changed', async () => {
    await db.as(A.ceo, `select public.update_project($1, 'Shivalik Heights', 'SH-01', 'Nerul', null, null, null, 'active')`, [assignedProject]);
    const [log] = await db.as<{ metadata: { changed: string[] } }>(A.ceo,
      `select metadata from public.audit_logs where action = 'project.updated' and entity_id = $1 order by created_at desc limit 1`, [assignedProject]);
    expect(log!.metadata.changed.sort()).toEqual(['code', 'site_address', 'status']);
  });

  it('enforces unique project codes per business, case-insensitively', async () => {
    await expect(db.as(A.ceo, `select public.create_project($1, 'Dup', 'sh-01')`, [A.businessId])).rejects.toThrow(/duplicate key/);
    await expect(db.as(B.ceo, `select public.create_project($1, 'Same code other biz', 'SH-01')`, [B.businessId])).resolves.toBeDefined();
  });
});

describe('project members', () => {
  it('only active members of the same business can be assigned', async () => {
    await expect(db.as(A.ceo, `select public.add_project_member($1, $2)`, [assignedProject, B.engineer])).rejects.toThrow(/not an active member/);
    const pending = await db.createUser('pending-p@test.local');
    await db.as(A.ceo, `select public.add_business_member($1, $2, $3)`, [A.businessId, pending, A.roleId('engineer')]);
    await expect(db.as(A.ceo, `select public.add_project_member($1, $2)`, [assignedProject, pending])).rejects.toThrow(/not an active member/);
  });

  it('engineers cannot assign themselves', async () => {
    await expect(db.as(engineer2, `select public.add_project_member($1, $2)`, [otherProject, engineer2])).rejects.toThrow(denied);
  });

  it('removal revokes access', async () => {
    await db.as(A.ceo, `select public.add_project_member($1, $2)`, [otherProject, engineer2]);
    expect(await db.as(engineer2, `select id from public.projects`)).toEqual([{ id: otherProject }]);
    await db.as(A.ceo, `select public.remove_project_member($1, $2)`, [otherProject, engineer2]);
    expect(await db.as(engineer2, `select id from public.projects`)).toEqual([]);
  });
});
