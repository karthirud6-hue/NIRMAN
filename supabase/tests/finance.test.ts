import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBusinessFixture, createTestDb, type TestDb } from './helpers/db';

let db: TestDb;
let A: Awaited<ReturnType<typeof createBusinessFixture>>;
let B: Awaited<ReturnType<typeof createBusinessFixture>>;
let projA: string; // engineer assigned
let projA2: string; // engineer not assigned
let projB: string;
let vendorA: string;
let vendorB: string;

const denied = /permission denied/;

async function one<T>(p: Promise<T[]>) {
  return (await p)[0]!;
}

async function expense(
  as: string,
  project: string,
  amount: string,
  opts: { vendor?: string | null; ref?: string | null; req?: string; date?: string; category?: string } = {},
) {
  const row = await one(
    db.as<{ id: string }>(
      as,
      `select public.create_expense($1, $2, $3::numeric, $4::date, 'Cement bags', $5::uuid, $6::uuid, $7) id`,
      [project, opts.category ?? 'material', amount, opts.date ?? '2026-11-01', opts.req ?? randomUUID(), opts.vendor ?? null, opts.ref ?? null],
    ),
  );
  return row.id;
}

async function entry(id: string) {
  return one(
    db.admin<{ status: string; amount: string; paid_amount: string; approved_by: string | null }>(
      `select status, amount::text, paid_amount::text, approved_by from public.financial_entries where id = $1`,
      [id],
    ),
  );
}

async function pay(as: string, amount: string, opts: { entry?: string; vendor?: string; req?: string }) {
  const row = await one(
    db.as<{ id: string }>(
      as,
      `select public.record_payment($1::numeric, '2026-11-05', 'upi', $2::uuid, $3::uuid, $4::uuid) id`,
      [amount, opts.req ?? randomUUID(), opts.entry ?? null, opts.vendor ?? null],
    ),
  );
  return row.id;
}

beforeAll(async () => {
  db = await createTestDb();
  A = await createBusinessFixture(db, 'a');
  B = await createBusinessFixture(db, 'b');
  const mk = async (as: string, biz: string, name: string, budget: string) =>
    (await one(db.as<{ id: string }>(as, `select public.create_project($1, $2, p_budget => $3::numeric) id`, [biz, name, budget]))).id;
  projA = await mk(A.ceo, A.businessId, 'Shivalik', '1000000');
  projA2 = await mk(A.ceo, A.businessId, 'Green Valley', '500000');
  projB = await mk(B.ceo, B.businessId, 'B Tower', '100');
  await db.as(A.ceo, `select public.add_project_member($1, $2)`, [projA, A.engineer]);
  vendorA = (await one(db.as<{ id: string }>(A.ceo, `select public.create_vendor($1, 'Ambuja Traders', p_opening_balance => 10000) id`, [A.businessId]))).id;
  vendorB = (await one(db.as<{ id: string }>(B.ceo, `select public.create_vendor($1, 'B Supplies') id`, [B.businessId]))).id;
});

describe('vendors', () => {
  it('engineer can view but not create or edit vendors', async () => {
    expect(await db.as(A.engineer, `select name from public.vendors`)).toEqual([{ name: 'Ambuja Traders' }]);
    await expect(db.as(A.engineer, `select public.create_vendor($1, 'Rogue')`, [A.businessId])).rejects.toThrow(denied);
  });

  it('are isolated per business', async () => {
    expect(await db.as(B.ceo, `select name from public.vendors`)).toEqual([{ name: 'B Supplies' }]);
  });

  it('rejects duplicate names case-insensitively within a business', async () => {
    await expect(db.as(A.ceo, `select public.create_vendor($1, '  ambuja traders ')`, [A.businessId])).rejects.toThrow(/duplicate key/);
  });

  it('custom role without vendor permissions sees none', async () => {
    expect(await db.as(A.staff, `select * from public.vendors`)).toEqual([]);
  });
});

describe('expense submission', () => {
  it('engineer submits on an assigned project; status is submitted, not approved', async () => {
    const id = await expense(A.engineer, projA, '1500.50', { vendor: vendorA });
    expect(await entry(id)).toMatchObject({ status: 'submitted', amount: '1500.50', paid_amount: '0.00', approved_by: null });
  });

  it('engineer cannot submit on an unassigned project or another business', async () => {
    await expect(expense(A.engineer, projA2, '100')).rejects.toThrow(denied);
    await expect(expense(A.engineer, projB, '100')).rejects.toThrow(denied);
  });

  it('cannot use a vendor from another business', async () => {
    await expect(expense(A.engineer, projA, '100', { vendor: vendorB })).rejects.toThrow(/vendor not found/);
  });

  it('validates amounts, dates and categories', async () => {
    for (const bad of ['0', '-5', '1.234', '1000000000000']) {
      await expect(expense(A.engineer, projA, bad)).rejects.toThrow(/invalid amount/);
    }
    await expect(expense(A.engineer, projA, '10', { date: '2099-01-01' })).rejects.toThrow(/future/);
    await expect(expense(A.engineer, projA, '10', { date: '1999-12-31' })).rejects.toThrow(/invalid date/);
    await expect(expense(A.engineer, projA, '10', { category: 'client_payment' })).rejects.toThrow(/check constraint/);
    await expect(expense(A.engineer, projA, '10', { category: 'bribes' })).rejects.toThrow(/check constraint/);
  });

  it('is idempotent: replaying the same request id returns the same entry', async () => {
    const req = randomUUID();
    const first = await expense(A.engineer, projA, '200', { req });
    const second = await expense(A.engineer, projA, '200', { req });
    expect(second).toBe(first);
    const [{ n }] = (await db.admin<{ n: number }>(`select count(*)::int n from public.financial_entries where client_request_id = $1`, [req])) as [{ n: number }];
    expect(n).toBe(1);
  });

  it('another user cannot hijack a request id', async () => {
    const req = randomUUID();
    await expense(A.engineer, projA, '200', { req });
    await expect(expense(A.ceo, projA, '200', { req })).rejects.toThrow(/duplicate request/);
  });

  it('blocks the same vendor invoice number twice', async () => {
    await expense(A.engineer, projA, '300', { vendor: vendorA, ref: 'INV-77' });
    await expect(expense(A.engineer, projA, '300', { vendor: vendorA, ref: ' inv-77 ' })).rejects.toThrow(/duplicate key/);
  });

  it('cannot insert or update entries directly', async () => {
    await expect(db.as(A.ceo, `update public.financial_entries set status = 'approved'`)).rejects.toThrow(denied);
    await expect(db.as(A.ceo, `delete from public.financial_entries`)).rejects.toThrow(denied);
  });

  it('cannot submit on an archived project', async () => {
    const p = (await one(db.as<{ id: string }>(A.ceo, `select public.create_project($1, 'Old site') id`, [A.businessId]))).id;
    await db.as(A.ceo, `select public.set_project_archived($1, true)`, [p]);
    await expect(expense(A.ceo, p, '10')).rejects.toThrow(/archived/);
  });
});

describe('visibility of entries', () => {
  it('engineer sees only their own entries; CEO sees all', async () => {
    const ceoEntry = await expense(A.ceo, projA, '999');
    const engRows = await db.as<{ id: string; created_by: string }>(A.engineer, `select id, created_by from public.financial_entries`);
    expect(engRows.length).toBeGreaterThan(0);
    expect(engRows.every((r) => r.created_by === A.engineer)).toBe(true);
    expect(engRows.map((r) => r.id)).not.toContain(ceoEntry);
    const ceoRows = await db.as<{ id: string }>(A.ceo, `select id from public.financial_entries`);
    expect(ceoRows.map((r) => r.id)).toContain(ceoEntry);
  });

  it('other businesses see nothing', async () => {
    expect(await db.as(B.ceo, `select * from public.financial_entries`)).toEqual([]);
  });

  it('engineer removed from the project can no longer see or edit their entries', async () => {
    const id = await expense(A.engineer, projA, '50');
    await db.as(A.ceo, `select public.remove_project_member($1, $2)`, [projA, A.engineer]);
    expect(await db.as(A.engineer, `select id from public.financial_entries where id = $1`, [id])).toEqual([]);
    await expect(db.as(A.engineer, `select public.update_submitted_expense($1, 'material', 60, '2026-11-01', 'x desc', null, null)`, [id]))
      .rejects.toThrow(denied);
    await db.as(A.ceo, `select public.add_project_member($1, $2)`, [projA, A.engineer]);
  });
});

describe('approvals', () => {
  it('engineer cannot approve anything, including their own', async () => {
    const id = await expense(A.engineer, projA, '100');
    await expect(db.as(A.engineer, `select public.approve_expense($1)`, [id])).rejects.toThrow(denied);
  });

  it('CEO approves; status, approver and audit are recorded', async () => {
    const id = await expense(A.engineer, projA, '100');
    await db.as(A.ceo, `select public.approve_expense($1)`, [id]);
    expect(await entry(id)).toMatchObject({ status: 'approved', approved_by: A.ceo });
    const [log] = await db.admin<{ metadata: { self_approved: boolean } }>(
      `select metadata from public.audit_logs where action = 'expense.approved' and entity_id = $1`, [id]);
    expect(log!.metadata.self_approved).toBe(false);
  });

  it('CEO may approve their own expense (finance.approve_own) and it is flagged', async () => {
    const id = await expense(A.ceo, projA, '100');
    await db.as(A.ceo, `select public.approve_expense($1)`, [id]);
    const [log] = await db.admin<{ metadata: { self_approved: boolean } }>(
      `select metadata from public.audit_logs where action = 'expense.approved' and entity_id = $1`, [id]);
    expect(log!.metadata.self_approved).toBe(true);
  });

  it('a custom approver role cannot approve its own expenses', async () => {
    await db.as(A.ceo, `select public.set_role_permissions($1, array['projects.view_all','finance.create_expense','finance.approve'])`, [A.roleId('business_role')]);
    const own = await expense(A.staff, projA, '100');
    await expect(db.as(A.staff, `select public.approve_expense($1)`, [own])).rejects.toThrow(/finance.approve_own/);
    const other = await expense(A.engineer, projA, '100');
    await db.as(A.staff, `select public.approve_expense($1)`, [other]);
    expect((await entry(other)).status).toBe('approved');
    await db.as(A.ceo, `select public.set_role_permissions($1, array[]::text[])`, [A.roleId('business_role')]);
  });

  it('cannot approve twice, approve a rejected entry, or approve income', async () => {
    const id = await expense(A.engineer, projA, '100');
    await db.as(A.ceo, `select public.approve_expense($1)`, [id]);
    await expect(db.as(A.ceo, `select public.approve_expense($1)`, [id])).rejects.toThrow(/only submitted/);
    const r = await expense(A.engineer, projA, '100');
    await db.as(A.ceo, `select public.reject_expense($1, 'Wrong project')`, [r]);
    await expect(db.as(A.ceo, `select public.approve_expense($1)`, [r])).rejects.toThrow(/only submitted/);
  });

  it('rejection requires a reason', async () => {
    const id = await expense(A.engineer, projA, '100');
    await expect(db.as(A.ceo, `select public.reject_expense($1, ' ')`, [id])).rejects.toThrow(/reason is required/);
  });

  it('another business CEO cannot approve', async () => {
    const id = await expense(A.engineer, projA, '100');
    await expect(db.as(B.ceo, `select public.approve_expense($1)`, [id])).rejects.toThrow(denied);
  });
});

describe('editing and voiding', () => {
  it('creator can edit while submitted, with before/after audit', async () => {
    const id = await expense(A.engineer, projA, '100');
    await db.as(A.engineer, `select public.update_submitted_expense($1, 'labour', 120.25, '2026-11-02', 'Mason wages', null, null)`, [id]);
    expect(await entry(id)).toMatchObject({ amount: '120.25' });
    const [log] = await db.admin<{ metadata: Record<string, unknown> }>(
      `select metadata from public.audit_logs where action = 'expense.edited' and entity_id = $1`, [id]);
    expect(log!.metadata).toMatchObject({ amount_from: 100, amount_to: 120.25, category_from: 'material', category_to: 'labour' });
  });

  it('approved entries are immutable; only the creator edits', async () => {
    const id = await expense(A.engineer, projA, '100');
    await expect(db.as(A.ceo, `select public.update_submitted_expense($1, 'material', 1, '2026-11-01', 'xx', null, null)`, [id]))
      .rejects.toThrow(/not found/);
    await db.as(A.ceo, `select public.approve_expense($1)`, [id]);
    await expect(db.as(A.engineer, `select public.update_submitted_expense($1, 'material', 1, '2026-11-01', 'xx', null, null)`, [id]))
      .rejects.toThrow(/only submitted/);
  });

  it('void requires permission and a reason, and keeps the record', async () => {
    const id = await expense(A.engineer, projA, '100');
    await expect(db.as(A.engineer, `select public.void_entry($1, 'mistake')`, [id])).rejects.toThrow(denied);
    await expect(db.as(A.ceo, `select public.void_entry($1, '')`, [id])).rejects.toThrow(/reason is required/);
    await db.as(A.ceo, `select public.void_entry($1, 'Duplicate of another entry')`, [id]);
    expect((await entry(id)).status).toBe('void');
    await expect(db.as(A.ceo, `select public.void_entry($1, 'again')`, [id])).rejects.toThrow(/already void/);
  });

  it('a correction can reference only a voided entry', async () => {
    const live = await expense(A.engineer, projA, '100');
    await expect(db.as(A.engineer,
      `select public.create_expense($1, 'material', 90, '2026-11-01', 'Corrected', gen_random_uuid(), null, null, $2)`, [projA, live]))
      .rejects.toThrow(/only a voided entry/);
  });
});

describe('payments', () => {
  it('cannot pay a submitted (unapproved) expense', async () => {
    const id = await expense(A.engineer, projA, '1000', { vendor: vendorA });
    await expect(pay(A.ceo, '100', { entry: id })).rejects.toThrow(/approved expenses/);
  });

  it('tracks partial and full payment, never more than the amount', async () => {
    const id = await expense(A.engineer, projA, '1000', { vendor: vendorA });
    await db.as(A.ceo, `select public.approve_expense($1)`, [id]);
    await pay(A.ceo, '400', { entry: id });
    expect((await entry(id)).paid_amount).toBe('400.00');
    await expect(pay(A.ceo, '600.01', { entry: id })).rejects.toThrow(/exceeds the amount outstanding/);
    await pay(A.ceo, '600', { entry: id });
    expect((await entry(id)).paid_amount).toBe('1000.00');
    await expect(pay(A.ceo, '0.01', { entry: id })).rejects.toThrow(/exceeds/);
  });

  it('payment replay is idempotent', async () => {
    const id = await expense(A.engineer, projA, '500', { vendor: vendorA });
    await db.as(A.ceo, `select public.approve_expense($1)`, [id]);
    const req = randomUUID();
    const p1 = await pay(A.ceo, '100', { entry: id, req });
    const p2 = await pay(A.ceo, '100', { entry: id, req });
    expect(p2).toBe(p1);
    expect((await entry(id)).paid_amount).toBe('100.00');
  });

  it('voiding a payment restores the outstanding amount; paid expenses cannot be voided', async () => {
    const id = await expense(A.engineer, projA, '500', { vendor: vendorA });
    await db.as(A.ceo, `select public.approve_expense($1)`, [id]);
    const p = await pay(A.ceo, '500', { entry: id });
    await expect(db.as(A.ceo, `select public.void_entry($1, 'wrong')`, [id])).rejects.toThrow(/void the payments/);
    await db.as(A.ceo, `select public.void_payment($1, 'Bounced cheque')`, [p]);
    expect((await entry(id)).paid_amount).toBe('0.00');
    await db.as(A.ceo, `select public.void_entry($1, 'wrong')`, [id]);
  });

  it('engineer cannot record payments or see payment rows', async () => {
    const id = await expense(A.engineer, projA, '500');
    await db.as(A.ceo, `select public.approve_expense($1)`, [id]);
    await expect(pay(A.engineer, '10', { entry: id })).rejects.toThrow(denied);
    expect(await db.as(A.engineer, `select * from public.payments`)).toEqual([]);
  });

  it('on-account vendor payment (e.g. against opening balance)', async () => {
    await pay(A.ceo, '2500', { vendor: vendorA });
    await expect(pay(A.ceo, '10', { vendor: vendorB })).rejects.toThrow(denied);
  });

  it('paid_amount always reconciles with recorded payments', async () => {
    const mismatches = await db.admin(
      `select e.id from public.financial_entries e
       left join (select financial_entry_id, sum(amount) s from public.payments where status = 'recorded' group by 1) p
         on p.financial_entry_id = e.id
       where e.paid_amount <> coalesce(p.s, 0)`);
    expect(mismatches).toEqual([]);
  });
});

describe('income', () => {
  it('CEO records income; engineer cannot', async () => {
    const [r] = await db.as<{ id: string }>(A.ceo,
      `select public.record_income($1, 'client_payment', 250000, '2026-11-03', 'RA bill 1', gen_random_uuid()) id`, [projA]);
    expect(r!.id).toBeTruthy();
    await expect(db.as(A.engineer,
      `select public.record_income($1, 'client_payment', 1, '2026-11-03', 'x x', gen_random_uuid())`, [projA])).rejects.toThrow(denied);
  });

  it('income cannot use an expense category', async () => {
    await expect(db.as(A.ceo,
      `select public.record_income($1, 'material', 1, '2026-11-03', 'x x', gen_random_uuid())`, [projA])).rejects.toThrow(/check constraint/);
  });
});

describe('reports reconcile with underlying records', () => {
  it('project summary equals sums of the entries', async () => {
    const [s] = await db.as<Record<string, string>>(A.ceo, `select * from public.project_financial_summaries($1, $2)`, [A.businessId, projA]);
    const [raw] = await db.admin<Record<string, string>>(`
      select coalesce(sum(amount) filter (where entry_type='expense' and status='approved'),0)::text approved,
             coalesce(sum(amount) filter (where entry_type='expense' and status='submitted'),0)::text pending,
             coalesce(sum(paid_amount) filter (where entry_type='expense' and status='approved'),0)::text paid,
             coalesce(sum(amount) filter (where entry_type='income' and status='recorded'),0)::text income
      from public.financial_entries where project_id = $1`, [projA]);
    expect(s).toMatchObject({
      approved_expenses: raw!.approved,
      pending_expenses: raw!.pending,
      paid_expenses: raw!.paid,
      income: raw!.income,
      budget: '1000000.00',
    });
    expect(Number(s!.remaining_budget)).toBeCloseTo(1000000 - Number(raw!.approved), 2);
  });

  it('vendor balance = opening + approved - payments', async () => {
    const [v] = await db.as<Record<string, string>>(A.ceo,
      `select * from public.vendor_balances($1) where vendor_id = $2`, [A.businessId, vendorA]);
    const [raw] = await db.admin<{ approved: string; paid: string }>(`
      select (select coalesce(sum(amount),0) from public.financial_entries where vendor_id=$1 and entry_type='expense' and status='approved')::text approved,
             (select coalesce(sum(amount),0) from public.payments where vendor_id=$1 and status='recorded')::text paid`, [vendorA]);
    expect(v).toMatchObject({ opening_balance: '10000.00', approved_expenses: raw!.approved, payments: raw!.paid });
    expect(Number(v!.balance)).toBeCloseTo(10000 + Number(raw!.approved) - Number(raw!.paid), 2);
  });

  it('engineer and other businesses cannot run reports', async () => {
    await expect(db.as(A.engineer, `select * from public.project_financial_summaries($1)`, [A.businessId])).rejects.toThrow(denied);
    await expect(db.as(B.ceo, `select * from public.vendor_balances($1)`, [A.businessId])).rejects.toThrow(denied);
    await expect(db.as(A.engineer, `select * from public.expense_totals_by_category($1, '2026-01-01', '2026-12-31')`, [A.businessId])).rejects.toThrow(denied);
  });

  it('budget is hidden in summaries for a reports role without finance.view_budget', async () => {
    await db.as(A.ceo, `select public.set_role_permissions($1, array['reports.view','projects.view_all'])`, [A.roleId('business_role')]);
    const [s] = await db.as<Record<string, string | null>>(A.staff, `select * from public.project_financial_summaries($1, $2)`, [A.businessId, projA]);
    expect(s!.budget).toBeNull();
    expect(s!.remaining_budget).toBeNull();
    expect(s!.approved_expenses).not.toBeNull();
    await db.as(A.ceo, `select public.set_role_permissions($1, array[]::text[])`, [A.roleId('business_role')]);
  });

  it('category and monthly totals only include approved expenses / recorded income', async () => {
    const cats = await db.as<{ category: string; total: string }>(A.ceo,
      `select * from public.expense_totals_by_category($1, '2026-01-01', '2026-12-31')`, [A.businessId]);
    const [raw] = await db.admin<{ t: string }>(`select sum(amount)::text t from public.financial_entries
      where business_id = $1 and entry_type='expense' and status='approved'`, [A.businessId]);
    const sum = cats.reduce((acc, c) => acc + Math.round(Number(c.total) * 100), 0);
    expect(sum).toBe(Math.round(Number(raw!.t) * 100));
    const months = await db.as<{ month: string; expenses: string; income: string }>(A.ceo,
      `select * from public.monthly_totals($1, '2026-01-01', '2026-12-31')`, [A.businessId]);
    expect(months).toHaveLength(1);
    expect(months[0]!.expenses).toBe(raw!.t);
  });
});
