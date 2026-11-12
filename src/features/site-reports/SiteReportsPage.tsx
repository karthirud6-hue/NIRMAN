import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CloudRain, Plus, Users } from 'lucide-react';
import { Alert, Card, EmptyState, PageHeader, SelectField, Spinner } from '../../components/ui';
import { formatDate } from '../../lib/format';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { WEATHER } from './shared';

const PAGE = 30;

export function SiteReportsPage() {
  const { current, can } = useWorkspace();
  const businessId = current?.businessId ?? '';
  const [project, setProject] = useState('');
  const [blockersOnly, setBlockersOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const projects = useAsync(
    async () => must(await db().from('projects').select('id, name').eq('business_id', businessId).order('name')),
    [businessId],
  );

  const reports = useAsync(async () => {
    let q = db()
      .from('site_updates')
      .select('id, report_date, work_completed, blockers, weather, workers_count, project:projects(name), author:profiles!site_updates_author_id_fkey(full_name, email)')
      .eq('business_id', businessId)
      .order('report_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit + 1);
    if (project) q = q.eq('project_id', project);
    if (blockersOnly) q = q.not('blockers', 'is', null);
    return must(await q);
  }, [businessId, project, blockersOnly, limit]);

  const rows = reports.status === 'ready' ? reports.data.slice(0, limit) : [];

  return (
    <>
      <PageHeader
        title="Site reports"
        description="Daily progress from the sites."
        actions={
          can('site_updates.create') && (
            <Link
              to={`/site-reports/new${project ? `?project=${project}` : ''}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
            >
              <Plus className="size-4" aria-hidden /> Today's report
            </Link>
          )
        }
      />
      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-4">
          <SelectField label="Project" value={project} onChange={(e) => setProject(e.target.value)} className="min-w-56">
            <option value="">All projects</option>
            {projects.status === 'ready' &&
              projects.data.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </SelectField>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="size-5 accent-amber-600" checked={blockersOnly} onChange={(e) => setBlockersOnly(e.target.checked)} />
            Only reports with blockers
          </label>
        </div>
      </Card>

      {reports.status === 'loading' && <Spinner />}
      {reports.status === 'error' && <Alert tone="error">{reports.error}</Alert>}
      {reports.status === 'ready' && rows.length === 0 && <EmptyState title="No site reports yet" />}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id}>
            <Link to={`/site-reports/${r.id}`} className="block rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 hover:ring-amber-400">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-slate-900">
                  {formatDate(r.report_date)} · {r.project?.name}
                </p>
                <p className="text-xs text-slate-500">{r.author?.full_name || r.author?.email}</p>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-slate-700">{r.work_completed}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                {r.workers_count !== null && (
                  <span className="flex items-center gap-1">
                    <Users className="size-3.5" aria-hidden /> {r.workers_count} workers
                  </span>
                )}
                {r.weather && (
                  <span className="flex items-center gap-1">
                    <CloudRain className="size-3.5" aria-hidden /> {WEATHER[r.weather] ?? r.weather}
                  </span>
                )}
                {r.blockers && (
                  <span className="flex items-center gap-1 font-medium text-amber-800">
                    <AlertTriangle className="size-3.5" aria-hidden /> Blocker: {r.blockers.slice(0, 60)}
                    {r.blockers.length > 60 && '…'}
                  </span>
                )}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {reports.status === 'ready' && reports.data.length > limit && (
        <div className="mt-4 text-center">
          <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-amber-700 hover:bg-amber-50">
            Show more
          </button>
        </div>
      )}
    </>
  );
}
