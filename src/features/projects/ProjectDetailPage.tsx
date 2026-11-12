import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin } from 'lucide-react';
import { Attachments } from '../../components/Attachments';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, SelectField, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { formatDate, formatINR } from '../../lib/format';
import { decimalArg, parseMoneyInput } from '../../lib/money';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { ProjectForm, type ProjectFormValues } from './ProjectForm';
import { statusLabel, statusTone } from './shared';
import { percent, toPaise } from '../finance/constants';

type Message = { tone: 'success' | 'error'; text: string } | null;

export function ProjectDetailPage() {
  const { projectId = '' } = useParams();
  const { current, can } = useWorkspace();
  const businessId = current?.businessId ?? '';
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const project = useAsync(async () => {
    const { data, error } = await db()
      .from('projects')
      .select('id, name, code, site_address, description, status, start_date, end_date, created_at')
      .eq('id', projectId)
      .eq('business_id', businessId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }, [projectId, businessId]);

  if (project.status === 'loading') return <Spinner />;
  if (project.status === 'error') return <Alert tone="error">{project.error}</Alert>;
  if (!project.data) {
    return (
      <EmptyState title="Project not found">
        It may not exist, or you may not be assigned to it.{' '}
        <Link to="/projects" className="text-amber-700 hover:underline">
          Back to projects
        </Link>
      </EmptyState>
    );
  }

  const p = project.data;
  const archived = p.status === 'archived';

  async function saveDetails(v: ProjectFormValues) {
    const { error } = await db().rpc('update_project', {
      p_project_id: p.id,
      p_name: v.name,
      p_code: v.code as string,
      p_site_address: v.site_address as string,
      p_description: v.description as string,
      p_start_date: v.start_date as string,
      p_end_date: v.end_date as string,
      p_status: v.status,
    });
    if (error) return friendlyError(error);
    setEditing(false);
    setMessage({ tone: 'success', text: 'Project details saved.' });
    project.reload();
    return null;
  }

  async function setArchived(value: boolean) {
    setArchiving(true);
    const { error } = await db().rpc('set_project_archived', { p_project_id: p.id, p_archived: value });
    setArchiving(false);
    setConfirmArchive(false);
    setMessage(
      error
        ? { tone: 'error', text: friendlyError(error) }
        : { tone: 'success', text: value ? 'Project archived. Its records are kept.' : 'Project restored (status: on hold).' },
    );
    if (!error) project.reload();
  }

  return (
    <>
      <Link to="/projects" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> All projects
      </Link>
      <PageHeader
        title={p.name}
        description={p.code ?? undefined}
        actions={
          <>
            <Badge tone={statusTone(p.status)}>{statusLabel(p.status)}</Badge>
            {can('finance.create_expense') && !archived && (
              <Link
                to={`/finance/new?type=expense&project=${p.id}`}
                className="inline-flex min-h-11 items-center rounded-lg bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
              >
                Add expense
              </Link>
            )}
            {can('projects.edit') && !archived && !editing && (
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Edit details
              </Button>
            )}
          </>
        }
      />
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}
      {archived && (
        <div className="mb-4">
          <Alert tone="warning">This project is archived. Its history is kept, but it cannot be edited until restored.</Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            {editing ? (
              <ProjectForm
                initial={{ ...p, status: p.status as ProjectFormValues['status'] }}
                showBudget={false}
                submitLabel="Save changes"
                onCancel={() => setEditing(false)}
                onSubmit={(v) => saveDetails(v)}
              />
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <Detail label="Site address">
                  {p.site_address ? (
                    <span className="flex items-center gap-1">
                      <MapPin className="size-4" aria-hidden /> {p.site_address}
                    </span>
                  ) : (
                    '-'
                  )}
                </Detail>
                <Detail label="Dates">
                  {p.start_date ? formatDate(p.start_date) : '-'} → {p.end_date ? formatDate(p.end_date) : '-'}
                </Detail>
                <Detail label="Description" wide>
                  <span className="whitespace-pre-wrap">{p.description || '-'}</span>
                </Detail>
                <Detail label="Created">{formatDate(p.created_at)}</Detail>
              </dl>
            )}
          </Card>
          <MembersCard projectId={p.id} businessId={businessId} canManage={can('projects.manage_members') && !archived} />
          {can('documents.view') && (
            <Card>
              <Attachments
                title="Project documents"
                filter={{ column: 'project_id', value: p.id }}
                target={{ documentType: 'drawing', projectId: p.id }}
                typeOptions={['drawing', 'approval', 'report', 'photo', 'other']}
                canUpload={can('documents.upload') && !archived}
                emptyText="No drawings, approvals or other documents yet."
              />
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {can('finance.view_budget') && (
            <BudgetCard projectId={p.id} canManage={can('finance.manage_budget') && !archived} />
          )}
          {can('projects.archive') && (
            <Card>
              <h2 className="font-semibold">{archived ? 'Restore project' : 'Archive project'}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {archived
                  ? 'Restoring makes the project editable again.'
                  : 'Archiving hides the project from the open list. Nothing is deleted.'}
              </p>
              <div className="mt-3 flex gap-2">
                {archived ? (
                  <Button variant="secondary" loading={archiving} onClick={() => void setArchived(false)}>
                    Restore
                  </Button>
                ) : confirmArchive ? (
                  <>
                    <Button variant="danger" loading={archiving} onClick={() => void setArchived(true)}>
                      Confirm archive
                    </Button>
                    <Button variant="ghost" onClick={() => setConfirmArchive(false)}>
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button variant="secondary" onClick={() => setConfirmArchive(true)}>
                    Archive
                  </Button>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function Detail({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-slate-900">{children}</dd>
    </div>
  );
}

function BudgetCard({ projectId, canManage }: { projectId: string; canManage: boolean }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const budget = useAsync(async () => {
    const { data, error: err } = await db()
      .from('project_budgets')
      .select('amount::text, updated_at')
      .eq('project_id', projectId)
      .maybeSingle();
    if (err) throw err;
    return data;
  }, [projectId]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = parseMoneyInput(String(new FormData(e.currentTarget).get('amount') ?? ''));
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(undefined);
    setSaving(true);
    const { error: err } = await db().rpc('set_project_budget', { p_project_id: projectId, p_amount: decimalArg(parsed.value) });
    setSaving(false);
    if (err) setError(friendlyError(err));
    else {
      setEditing(false);
      budget.reload();
    }
  }

  return (
    <Card>
      <h2 className="font-semibold">Budget</h2>
      {budget.status === 'loading' && <Spinner />}
      {budget.status === 'error' && <Alert tone="error">{budget.error}</Alert>}
      {budget.status === 'ready' && !editing && (
        <>
          <p className="mt-2 text-2xl font-bold text-slate-900">{budget.data ? formatINR(budget.data.amount) : 'Not set'}</p>
          {budget.data && <p className="text-xs text-slate-500">Last changed {formatDate(budget.data.updated_at)}</p>}
          <SpendSummary projectId={projectId} />
          {canManage && (
            <Button variant="secondary" className="mt-3" onClick={() => setEditing(true)}>
              {budget.data ? 'Change budget' : 'Set budget'}
            </Button>
          )}
        </>
      )}
      {editing && (
        <form onSubmit={onSubmit} noValidate className="mt-3 space-y-3">
          <TextField
            label="Budget (₹)"
            name="amount"
            inputMode="decimal"
            defaultValue={budget.status === 'ready' && budget.data ? budget.data.amount : ''}
            error={error}
            hint="Every change is recorded in the audit log"
          />
          <div className="flex gap-2">
            <Button type="submit" loading={saving}>
              Save budget
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

/** Spent / pending / remaining from the database's own summary function. */
function SpendSummary({ projectId }: { projectId: string }) {
  const { current, can } = useWorkspace();
  const allowed = can('reports.view') || can('finance.view_all');
  const summary = useAsync(async () => {
    if (!allowed || !current) return null;
    const rows = must(await db().rpc('project_financial_summaries', { p_business_id: current.businessId, p_project_id: projectId }));
    return rows[0] ?? null;
  }, [projectId, allowed, current?.businessId]);

  if (!allowed || summary.status !== 'ready' || !summary.data) return null;
  const s = summary.data;
  const used = s.budget ? percent(s.approved_expenses, s.budget) : null;
  const over = s.remaining_budget !== null && toPaise(s.remaining_budget) < 0n;
  return (
    <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
      {used !== null && (
        <div>
          <div
            className="h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={Math.min(used, 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Budget used"
          >
            <div className={`h-full rounded-full ${over ? 'bg-red-600' : 'bg-amber-500'}`} style={{ width: `${Math.min(used, 100)}%` }} />
          </div>
          <p className={`mt-1 text-xs ${over ? 'font-semibold text-red-700' : 'text-slate-500'}`}>
            {used}% used{over && ' (over budget)'}
          </p>
        </div>
      )}
      <Row label="Spent (approved)" value={formatINR(s.approved_expenses)} />
      <Row label="Awaiting approval" value={formatINR(s.pending_expenses)} />
      {s.remaining_budget && <Row label="Remaining" value={formatINR(s.remaining_budget)} strong />}
      <Row label="Paid to vendors" value={formatINR(s.paid_expenses)} />
      <Row label="Income received" value={formatINR(s.income)} />
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-slate-600">{label}</span>
      <span className={`tabular-nums ${strong ? 'font-bold text-slate-900' : 'font-medium'}`}>{value}</span>
    </div>
  );
}

function MembersCard({ projectId, businessId, canManage }: { projectId: string; businessId: string; canManage: boolean }) {
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const data = useAsync(async () => {
    const client = db();
    const members = must(
      await client
        .from('project_members')
        .select('user_id, created_at, profile:profiles!project_members_user_id_fkey(full_name, email)')
        .eq('project_id', projectId)
        .order('created_at'),
    );
    // Candidates are only needed (and only readable) by people who can assign.
    const candidates = canManage
      ? must(
          await client
            .from('business_members')
            .select('user_id, profile:profiles!business_members_user_id_fkey(full_name, email)')
            .eq('business_id', businessId)
            .eq('status', 'active'),
        )
      : [];
    return { members, candidates };
  }, [projectId, businessId, canManage]);

  async function change(rpc: 'add_project_member' | 'remove_project_member', userId: string, ok: string) {
    setBusy(true);
    setMessage(null);
    const { error } = await db().rpc(rpc, { p_project_id: projectId, p_user_id: userId });
    setBusy(false);
    setMessage(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: ok });
    if (!error) data.reload();
  }

  async function onAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const userId = String(new FormData(e.currentTarget).get('user_id') ?? '');
    if (userId) await change('add_project_member', userId, 'Member assigned to the project.');
  }

  const assigned = new Set(data.status === 'ready' ? data.data.members.map((m) => m.user_id) : []);
  const available = data.status === 'ready' ? data.data.candidates.filter((c) => !assigned.has(c.user_id)) : [];

  return (
    <Card>
      <h2 className="font-semibold">Project team</h2>
      <p className="mt-1 text-sm text-slate-600">Assigned people can see this project. CEO-level roles see every project.</p>
      {message && (
        <div className="mt-3">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}
      {data.status === 'loading' && <Spinner />}
      {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
      {data.status === 'ready' && (
        <>
          {data.data.members.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No one is assigned yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {data.data.members.map((m) => (
                <li key={m.user_id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.profile?.full_name || m.profile?.email}</p>
                    <p className="truncate text-xs text-slate-500">{m.profile?.email}</p>
                  </div>
                  {canManage && (
                    <Button
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void change('remove_project_member', m.user_id, 'Member removed from the project.')}
                    >
                      Remove
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {canManage && available.length > 0 && (
            <form onSubmit={onAdd} className="mt-4 flex flex-wrap items-end gap-2">
              <SelectField label="Assign a member" name="user_id" defaultValue="" className="min-w-0 flex-1">
                <option value="" disabled>
                  Choose a person
                </option>
                {available.map((c) => (
                  <option key={c.user_id} value={c.user_id}>
                    {c.profile?.full_name ? `${c.profile.full_name} (${c.profile.email})` : c.profile?.email}
                  </option>
                ))}
              </SelectField>
              <Button type="submit" loading={busy}>
                Assign
              </Button>
            </form>
          )}
        </>
      )}
    </Card>
  );
}
