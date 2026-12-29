import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Alert, Badge, Card, EmptyState, PageHeader, SelectField, Spinner, TextField, cx } from '../../components/ui';
import { formatDate, formatINR } from '../../lib/format';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useAuth } from '../auth/AuthProvider';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { categoryLabel, ENTRY_STATUS, EXPENSE_CATEGORIES, INCOME_CATEGORIES, paymentState } from './constants';

type Tab = 'approvals' | 'all';
const PAGE_SIZE = 50;

export function FinancePage() {
  const { current, can } = useWorkspace();
  const { session } = useAuth();
  const businessId = current?.businessId ?? '';
  const canApprove = can('finance.approve');
  const seesAll = can('finance.view_all') || canApprove;
  const [tab, setTab] = useState<Tab>(canApprove ? 'approvals' : 'all');
  const [project, setProject] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const projects = useAsync(
    async () => must(await db().from('projects').select('id, name').eq('business_id', businessId).order('name')),
    [businessId],
  );

  const entries = useAsync(async () => {
    let q = db()
      .from('financial_entries')
      .select(
        'id, entry_type, category, amount::text, paid_amount::text, transaction_date, description, reference_no, status, created_by, project:projects(name), vendor:vendors(name), author:profiles!financial_entries_created_by_fkey(full_name, email)',
      )
      .eq('business_id', businessId)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit + 1);
    if (tab === 'approvals') q = q.eq('entry_type', 'expense').eq('status', 'submitted');
    else {
      if (type) q = q.eq('entry_type', type);
      if (status) q = q.eq('status', status);
    }
    if (project) q = q.eq('project_id', project);
    if (category) q = q.eq('category', category);
    if (from) q = q.gte('transaction_date', from);
    if (to) q = q.lte('transaction_date', to);
    return must(await q);
  }, [businessId, tab, project, type, status, category, from, to, limit]);

  const rows = useMemo(() => (entries.status === 'ready' ? entries.data.slice(0, limit) : []), [entries, limit]);
  const hasMore = entries.status === 'ready' && entries.data.length > limit;

  return (
    <>
      <PageHeader
        title="Finance"
        description={seesAll ? 'Expenses and income across your projects.' : 'Expenses you have submitted.'}
        actions={
          <>
            {can('finance.create_expense') && (
              <Link
                to="/finance/new?type=expense"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <Plus className="size-4" aria-hidden /> Expense
              </Link>
            )}
            {can('finance.create_income') && (
              <Link
                to="/finance/new?type=income"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-surface px-4 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50"
              >
                <Plus className="size-4" aria-hidden /> Income
              </Link>
            )}
          </>
        }
      />

      {canApprove && (
        <div role="tablist" aria-label="Finance views" className="mb-4 flex gap-2">
          {(
            [
              ['approvals', 'Awaiting approval'],
              ['all', 'All entries'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={tab === key}
              onClick={() => {
                setTab(key);
                setLimit(PAGE_SIZE);
              }}
              className={cx(
                'min-h-11 rounded-lg px-4 text-sm font-semibold',
                tab === key ? 'bg-brand-700 text-white' : 'bg-surface text-slate-700 ring-1 ring-slate-300',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <SelectField label="Project" value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">All projects</option>
            {projects.status === 'ready' &&
              projects.data.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </SelectField>
          {tab === 'all' && (
            <>
              <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">Expense & income</option>
                <option value="expense">Expenses</option>
                <option value="income">Income</option>
              </SelectField>
              <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Any status</option>
                {Object.entries(ENTRY_STATUS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </SelectField>
            </>
          )}
          <SelectField label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Any category</option>
            {Object.entries({ ...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES }).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </SelectField>
          <TextField label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <TextField label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </Card>

      {entries.status === 'loading' && <Spinner />}
      {entries.status === 'error' && <Alert tone="error">{entries.error}</Alert>}
      {entries.status === 'ready' && rows.length === 0 && (
        <EmptyState title={tab === 'approvals' ? 'Nothing waiting for approval' : 'No entries found'}>
          {tab === 'approvals' ? 'New expenses submitted by your team will appear here.' : 'Try changing the filters.'}
        </EmptyState>
      )}
      {rows.length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl bg-surface shadow-sm ring-1 ring-slate-200">
          {rows.map((e) => {
            const st = ENTRY_STATUS[e.status] ?? { label: e.status, tone: 'slate' as const };
            const pay = e.entry_type === 'expense' && e.status === 'approved' ? paymentState(e.amount, e.paid_amount) : null;
            return (
              <li key={e.id}>
                <Link to={`/finance/${e.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-900">{e.description}</p>
                    <p className="truncate text-xs text-slate-500">
                      {formatDate(e.transaction_date)} · {e.project?.name} · {categoryLabel(e.category)}
                      {e.vendor?.name && ` · ${e.vendor.name}`}
                      {seesAll && e.created_by !== session?.user.id && ` · by ${e.author?.full_name || e.author?.email}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {pay && <Badge tone={pay === 'paid' ? 'green' : pay === 'partial' ? 'amber' : 'slate'}>{pay === 'partial' ? 'Part paid' : pay === 'paid' ? 'Paid' : 'Unpaid'}</Badge>}
                    <span
                      className={cx(
                        'min-w-28 text-right font-semibold tabular-nums',
                        e.status === 'void' || e.status === 'rejected' ? 'text-slate-400 line-through' : e.entry_type === 'income' ? 'text-emerald-700' : 'text-slate-900',
                      )}
                    >
                      {e.entry_type === 'income' ? '+' : ''}
                      {formatINR(e.amount)}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {hasMore && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE_SIZE)}
            className="min-h-11 rounded-lg px-4 text-sm font-semibold text-link hover:bg-brand-50"
          >
            Show more
          </button>
        </div>
      )}
    </>
  );
}
