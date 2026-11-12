import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBusinessFixture, createTestDb, type TestDb } from './helpers/db';

let db: TestDb;
let A: Awaited<ReturnType<typeof createBusinessFixture>>;
let B: Awaited<ReturnType<typeof createBusinessFixture>>;
let projA: string; // engineer assigned
let projA2: string; // engineer not assigned
let engineer2: string; // assigned to projA too

const denied = /permission denied/;

async function one<T>(p: Promise<T[]>) {
  return (await p)[0]!;
}

async function begin(as: string, businessId: string, opts: Record<string, unknown> = {}) {
  return one(
    db.as<{ document_id: string; storage_path: string }>(
      as,
      `select * from public.begin_document_upload($1, $2, $3, $4, $5::bigint, $6::uuid, $7::uuid, $8::uuid)`,
      [
        businessId,
        opts.type ?? 'photo',
        opts.name ?? 'site.jpg',
        opts.mime ?? 'image/jpeg',
        opts.size ?? 200000,
        opts.project ?? null,
        opts.siteUpdate ?? null,
        opts.entry ?? null,
      ],
    ),
  );
}

/** Simulates the Storage API inserting the object as the user (RLS applies). */
async function putObject(as: string, path: string, size = 200000, mime = 'image/jpeg') {
  await db.as(as, `insert into storage.objects (bucket_id, name, metadata) values ('business-files', $1, $2::jsonb)`, [
    path,
    JSON.stringify({ size, mimetype: mime }),
  ]);
}

async function upload(as: string, businessId: string, opts: Record<string, unknown> = {}) {
  const r = await begin(as, businessId, opts);
  await putObject(as, r.storage_path, (opts.size as number) ?? 200000, (opts.mime as string) ?? 'image/jpeg');
  await db.as(as, `select public.complete_document_upload($1)`, [r.document_id]);
  return r;
}

async function siteUpdate(as: string, project: string, date = '2026-11-10', extra: { blockers?: string } = {}) {
  return (
    await one(
      db.as<{ id: string }>(
        as,
        `select public.create_site_update($1, $2::date, 'Slab shuttering on 2nd floor', $3::uuid, p_blockers => $4) id`,
        [project, date, randomUUID(), extra.blockers ?? null],
      ),
    )
  ).id;
}

beforeAll(async () => {
  db = await createTestDb();
  A = await createBusinessFixture(db, 'a');
  B = await createBusinessFixture(db, 'b');
  engineer2 = await db.createUser('eng2-docs@test.local');
  await db.as(A.ceo, `select public.add_business_member($1, $2, $3)`, [A.businessId, engineer2, A.roleId('engineer')]);
  await db.as(engineer2, `select public.accept_invitations()`);
  projA = (await one(db.as<{ id: string }>(A.ceo, `select public.create_project($1, 'Shivalik') id`, [A.businessId]))).id;
  projA2 = (await one(db.as<{ id: string }>(A.ceo, `select public.create_project($1, 'Green Valley') id`, [A.businessId]))).id;
  await db.as(A.ceo, `select public.add_project_member($1, $2)`, [projA, A.engineer]);
  await db.as(A.ceo, `select public.add_project_member($1, $2)`, [projA, engineer2]);
  // Tests use fixed report dates; pin "today" by allowing them (dates are within 7 days of 2026-11-12 only in CI time).
});

describe('site updates', () => {
  it('assigned engineer files a daily report; others on the project can read it', async () => {
    const today = (await one(db.admin<{ d: string }>(`select ((now() at time zone 'Asia/Kolkata')::date)::text d`))).d;
    const id = await siteUpdate(A.engineer, projA, today, { blockers: 'Cement delivery late' });
    expect(id).toBeTruthy();
    expect(await db.as(engineer2, `select id from public.site_updates where id = $1`, [id])).toEqual([{ id }]);
    expect(await db.as(A.ceo, `select id from public.site_updates where id = $1`, [id])).toEqual([{ id }]);
  });

  it('one report per author per project per day', async () => {
    const today = (await one(db.admin<{ d: string }>(`select ((now() at time zone 'Asia/Kolkata')::date)::text d`))).d;
    await expect(siteUpdate(A.engineer, projA, today)).rejects.toThrow(/duplicate key/);
  });

  it('cannot report on unassigned projects, other businesses, future or stale dates', async () => {
    const today = (await one(db.admin<{ d: string }>(`select ((now() at time zone 'Asia/Kolkata')::date)::text d`))).d;
    await expect(siteUpdate(A.engineer, projA2, today)).rejects.toThrow(denied);
    await expect(siteUpdate(B.ceo, projA, today)).rejects.toThrow(denied);
    await expect(siteUpdate(engineer2, projA, '2099-01-01')).rejects.toThrow(/future/);
    await expect(siteUpdate(engineer2, projA, '2020-01-01')).rejects.toThrow(/7 days/);
  });

  it('unassigned engineer and other businesses cannot read reports', async () => {
    const outsider = await db.createUser('eng3-docs@test.local');
    await db.as(A.ceo, `select public.add_business_member($1, $2, $3)`, [A.businessId, outsider, A.roleId('engineer')]);
    await db.as(outsider, `select public.accept_invitations()`);
    expect(await db.as(outsider, `select id from public.site_updates`)).toEqual([]);
    expect(await db.as(B.ceo, `select id from public.site_updates`)).toEqual([]);
  });

  it('only the author can edit, within the window', async () => {
    const [{ id }] = (await db.as<{ id: string }>(A.engineer, `select id from public.site_updates limit 1`)) as [{ id: string }];
    await db.as(A.engineer, `select public.update_site_update($1, 'Slab done', null, null, null, 'rain', 12)`, [id]);
    await expect(db.as(engineer2, `select public.update_site_update($1, 'x x x', null, null, null, null, null)`, [id])).rejects.toThrow(/not found/);
    await db.admin(`update public.site_updates set report_date = report_date - 3 where id = $1`, [id]);
    await expect(db.as(A.engineer, `select public.update_site_update($1, 'late edit', null, null, null, null, null)`, [id]))
      .rejects.toThrow(/editing window closed/);
  });

  it('no direct writes', async () => {
    await expect(db.as(A.engineer, `update public.site_updates set work_completed = 'x'`)).rejects.toThrow(denied);
  });
});

describe('document upload handshake', () => {
  it('uploads a project photo end to end', async () => {
    const r = await upload(A.engineer, A.businessId, { project: projA });
    expect(r.storage_path).toBe(`${A.businessId}/${projA}/${r.document_id}.jpg`);
    const [doc] = await db.as<{ status: string }>(A.engineer, `select status from public.documents where id = $1`, [r.document_id]);
    expect(doc!.status).toBe('ready');
  });

  it('storage rejects objects without a reservation, or at someone else\'s reserved path', async () => {
    await expect(putObject(A.engineer, `${A.businessId}/${projA}/${randomUUID()}.jpg`)).rejects.toThrow(/row-level security/);
    const r = await begin(A.engineer, A.businessId, { project: projA });
    await expect(putObject(engineer2, r.storage_path)).rejects.toThrow(/row-level security/);
  });

  it('pending uploads are invisible and cannot be completed without the object', async () => {
    const r = await begin(A.engineer, A.businessId, { project: projA });
    expect(await db.as(A.ceo, `select id from public.documents where id = $1`, [r.document_id])).toEqual([]);
    await expect(db.as(A.engineer, `select public.complete_document_upload($1)`, [r.document_id])).rejects.toThrow(/not found in storage/);
  });

  it('completion verifies the real stored type and size', async () => {
    const r = await begin(A.engineer, A.businessId, { project: projA, mime: 'image/jpeg' });
    await putObject(A.engineer, r.storage_path, 5000, 'text/html');
    await expect(db.as(A.engineer, `select public.complete_document_upload($1)`, [r.document_id])).rejects.toThrow(/does not match/);
  });

  it('validates declared type and size', async () => {
    await expect(begin(A.engineer, A.businessId, { project: projA, mime: 'text/html' })).rejects.toThrow(/unsupported/);
    await expect(begin(A.engineer, A.businessId, { project: projA, mime: 'image/jpeg', size: 11 * 1024 * 1024 })).rejects.toThrow(/too large/);
    await expect(begin(A.engineer, A.businessId, { project: projA, mime: 'application/pdf', size: 21 * 1024 * 1024 })).rejects.toThrow(/too large/);
    await expect(begin(A.engineer, A.businessId, { project: projA, mime: 'application/pdf', size: 15 * 1024 * 1024 })).resolves.toBeDefined();
  });

  it('sanitises file names', async () => {
    const r = await begin(A.engineer, A.businessId, { project: projA, name: '..\\..\\etc/passwd\u0001\u001f.jpg' });
    const [d] = await db.admin<{ original_name: string }>(`select original_name from public.documents where id = $1`, [r.document_id]);
    expect(d!.original_name).toBe('.._.._etc_passwd__.jpg');
    // NUL bytes never reach the database at all (Postgres rejects them in text).
    await expect(begin(A.engineer, A.businessId, { project: projA, name: 'a\u0000.jpg' })).rejects.toThrow(/0x00/);
  });

  it('cannot upload to unassigned projects or other businesses', async () => {
    await expect(begin(A.engineer, A.businessId, { project: projA2 })).rejects.toThrow(denied);
    await expect(begin(B.ceo, A.businessId, { project: projA })).rejects.toThrow(denied);
    const projB = (await one(db.as<{ id: string }>(B.ceo, `select public.create_project($1, 'B Tower') id`, [B.businessId]))).id;
    // A project from another business, passed with this business's id: rejected.
    await expect(begin(A.ceo, A.businessId, { project: projB })).rejects.toThrow(denied);
  });

  it('custom role without documents.upload cannot upload', async () => {
    await expect(begin(A.staff, A.businessId)).rejects.toThrow(denied);
  });
});

describe('document visibility and storage reads', () => {
  it('project members can read the object; outsiders cannot', async () => {
    const r = await upload(A.engineer, A.businessId, { project: projA });
    const read = (as: string) => db.as(as, `select name from storage.objects where name = $1`, [r.storage_path]);
    expect(await read(engineer2)).toHaveLength(1);
    expect(await read(A.ceo)).toHaveLength(1);
    expect(await read(B.ceo)).toEqual([]);
    const outsider = await db.createUser('eng4-docs@test.local');
    await db.as(A.ceo, `select public.add_business_member($1, $2, $3)`, [A.businessId, outsider, A.roleId('engineer')]);
    await db.as(outsider, `select public.accept_invitations()`);
    expect(await read(outsider)).toEqual([]);
    await expect(db.as(null, `select name from storage.objects`)).rejects.toThrow(denied);
  });

  it('a bill attached to an engineer\'s expense is hidden from other engineers but visible to the CEO', async () => {
    const [{ id: entry }] = (await db.as<{ id: string }>(A.engineer,
      `select public.create_expense($1, 'material', 500, '2026-11-01', 'Cement', gen_random_uuid()) id`, [projA])) as [{ id: string }];
    const r = await upload(A.engineer, A.businessId, { entry, type: 'bill' });
    expect(r.storage_path.startsWith(`${A.businessId}/${projA}/`)).toBe(true);
    expect(await db.as(engineer2, `select id from public.documents where id = $1`, [r.document_id])).toEqual([]);
    expect(await db.as(engineer2, `select name from storage.objects where name = $1`, [r.storage_path])).toEqual([]);
    expect(await db.as(A.ceo, `select id from public.documents where id = $1`, [r.document_id])).toHaveLength(1);
  });

  it('cannot attach to an expense you cannot see', async () => {
    const [{ id: entry }] = (await db.as<{ id: string }>(A.ceo,
      `select public.create_expense($1, 'material', 500, '2026-11-01', 'CEO purchase', gen_random_uuid()) id`, [projA])) as [{ id: string }];
    await expect(begin(A.engineer, A.businessId, { entry, type: 'bill' })).rejects.toThrow(/entry not found/);
  });

  it('site update photos follow the report\'s project', async () => {
    const [{ id: su }] = (await db.as<{ id: string }>(A.engineer, `select id from public.site_updates limit 1`)) as [{ id: string }];
    const r = await upload(A.engineer, A.businessId, { siteUpdate: su });
    const [d] = await db.as<{ project_id: string }>(engineer2, `select project_id from public.documents where id = $1`, [r.document_id]);
    expect(d!.project_id).toBe(projA);
  });

  it('files are immutable: no update or delete through storage', async () => {
    const r = await upload(A.engineer, A.businessId, { project: projA });
    await db.as(A.engineer, `delete from storage.objects where name = $1`, [r.storage_path]);
    await db.as(A.engineer, `update storage.objects set metadata = '{}' where name = $1`, [r.storage_path]);
    const [o] = await db.admin<{ metadata: { size: number } }>(`select metadata from storage.objects where name = $1`, [r.storage_path]);
    expect(o!.metadata.size).toBe(200000);
  });
});

describe('archiving', () => {
  it('uploader can archive their own recent file; others need documents.manage', async () => {
    const r = await upload(A.engineer, A.businessId, { project: projA });
    await expect(db.as(engineer2, `select public.archive_document($1)`, [r.document_id])).rejects.toThrow(denied);
    await db.as(A.engineer, `select public.archive_document($1)`, [r.document_id]);
    const r2 = await upload(engineer2, A.businessId, { project: projA });
    await db.as(A.ceo, `select public.archive_document($1)`, [r2.document_id]);
    const rows = await db.as<{ archived_at: string | null }>(A.ceo, `select archived_at from public.documents where id in ($1, $2)`, [r.document_id, r2.document_id]);
    expect(rows.every((x) => x.archived_at)).toBe(true);
  });

  it('uploads are audited with metadata only', async () => {
    const logs = await db.as<{ metadata: Record<string, unknown> }>(A.ceo,
      `select metadata from public.audit_logs where action = 'document.uploaded' limit 1`);
    expect(logs[0]!.metadata).toHaveProperty('size_bytes');
    expect(JSON.stringify(logs[0]!.metadata)).not.toMatch(/passwd|original_name/);
  });
});
