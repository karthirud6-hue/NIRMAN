import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Plus, Search } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Spinner, cx } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { formatDate, formatINR } from '../../lib/format';
import { decimalArg } from '../../lib/money';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { ProjectForm } from './ProjectForm';
import { PROJECT_STATUSES, STATUS_LABEL, statusLabel, statusTone, type ProjectStatus } from './shared';

type Filter = 'open' | ProjectStatus | 'all';

export function ProjectsPage() {
  const { current, can } = useWorkspace();
  const navigate = useNavigate();
  const businessId = current?.businessId ?? '';
  const canSeeBudget = can('finance.view_budget');
  const [filter, setFilter] = useState<Filter>('open');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  const data = useAsync(async () => {
    const client = db();
    const projects = must(
      await client
        .from('projects')
        .select('id, name, code, site_address, status, start_date, end_date, created_at')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false }),
    );
    const budgets = canSeeBudget
      ? must(await client.from('project_budgets').select('project_id, amount::text').eq('business_id', businessId))
      : [];
    return { projects, budgets: new Map(budgets.map((b) => [b.project_id, b.amount])) };
  }, [businessId, canSeeBudget]);

  const visible = useMemo(() => {
    if (data.status !== 'ready') return [];
    const q = query.trim().toLowerCase();
    return data.data.projects.filter((p) => {
      const statusOk = filter === 'all' || (filter === 'open' ? p.status !== 'archived' && p.status !== 'completed' : p.status === filter);
      const text = `${p.name} ${p.code ?? ''} ${p.site_address ?? ''}`.toLowerCase();
      return statusOk && (!q || text.includes(q));
    });
  }, [data, filter, query]);

  const filters: Array<[Filter, string]> = [
    ['open', 'Open'],
    ...PROJECT_STATUSES.map((s): [Filter, string] => [s, STATUS_LABEL[s]]),
    ['all', 'All'],
  ];

  return (
    <>
      <PageHeader
        title="Projects"
        description={can('projects.view_all') ? 'All construction projects in this business.' : 'Projects you are assigned to.'}
        actions={
          can('projects.create') &&
          !creating && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden /> New project
            </Button>
          )
        }
      />

      {creating && (
        <Card className="mb-6">
          <h2 className="mb-4 font-semibold">New project</h2>
          <ProjectForm
            showBudget={can('finance.manage_budget')}
            submitLabel="Create project"
            onCancel={() => setCreating(false)}
            onSubmit={async (v, budget) => {
              const { data: id, error } = await db().rpc('create_project', {
                p_business_id: businessId,
                p_name: v.name,
                p_code: v.code as string,
                p_site_address: v.site_address as string,
                p_description: v.description as string,
                p_start_date: v.start_date as string,
                p_end_date: v.end_date as string,
                p_status: v.status,
                ...(budget !== null && { p_budget: decimalArg(budget) }),
              });
              if (error) return friendlyError(error);
              navigate(`/projects/${id}`);
              return null;
            }}
          />
        </Card>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            aria-label="Search projects"
            placeholder="Search name, code or address"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-base"
          />
        </div>
        <div role="group" aria-label="Filter by status" className="flex gap-1 overflow-x-auto pb-1">
          {filters.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={cx(
                'min-h-10 shrink-0 rounded-full px-3 text-sm font-medium',
                filter === key ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {data.status === 'loading' && <Spinner />}
      {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
      {data.status === 'ready' && data.data.projects.length === 0 && (
        <EmptyState title="No projects yet">
          {can('projects.create') ? 'Create your first project to get started.' : 'You have not been assigned to any project yet.'}
        </EmptyState>
      )}
      {data.status === 'ready' && data.data.projects.length > 0 && visible.length === 0 && (
        <EmptyState title="No projects match">Try a different search or status filter.</EmptyState>
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {visible.map((p) => {
          const budget = data.status === 'ready' ? data.data.budgets.get(p.id) : undefined;
          return (
            <li key={p.id}>
              <Link
                to={`/projects/${p.id}`}
                className="block rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 hover:ring-amber-400 focus-visible:outline-2 focus-visible:outline-amber-600"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{p.name}</p>
                    {p.code && <p className="font-mono text-xs text-slate-500">{p.code}</p>}
                  </div>
                  <Badge tone={statusTone(p.status)}>{statusLabel(p.status)}</Badge>
                </div>
                {p.site_address && (
                  <p className="mt-2 flex items-center gap-1 truncate text-sm text-slate-600">
                    <MapPin className="size-4 shrink-0" aria-hidden /> {p.site_address}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  {p.start_date && <span>Start {formatDate(p.start_date)}</span>}
                  {p.end_date && <span>End {formatDate(p.end_date)}</span>}
                  {canSeeBudget && <span>Budget {budget ? formatINR(budget) : 'not set'}</span>}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
