import { Link } from 'react-router-dom';
import { Alert, Card, PageHeader, Spinner } from '../../components/ui';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useAuth } from '../auth/AuthProvider';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { STATUS_LABEL, type ProjectStatus } from '../projects/shared';

const SHOWN: ProjectStatus[] = ['active', 'planning', 'on_hold', 'completed'];

export function HomePage() {
  const { session } = useAuth();
  const { current } = useWorkspace();
  const businessId = current?.businessId ?? '';

  const counts = useAsync(async () => {
    const rows = must(await db().from('projects').select('status').eq('business_id', businessId));
    const map = new Map<string, number>();
    for (const r of rows) map.set(r.status, (map.get(r.status) ?? 0) + 1);
    return { map, total: rows.length };
  }, [businessId]);

  if (!current) return null;

  return (
    <>
      <PageHeader title={current.businessName} description={`Signed in as ${session?.user.email} · ${current.roleName}`} />
      <Card>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Projects</h2>
          <Link to="/projects" className="text-sm font-medium text-amber-700 hover:underline">
            View all
          </Link>
        </div>
        {counts.status === 'loading' && <Spinner />}
        {counts.status === 'error' && <Alert tone="error">{counts.error}</Alert>}
        {counts.status === 'ready' &&
          (counts.data.total === 0 ? (
            <p className="mt-2 text-sm text-slate-600">No projects yet.</p>
          ) : (
            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SHOWN.map((s) => (
                <div key={s} className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-xs font-medium text-slate-500">{STATUS_LABEL[s]}</dt>
                  <dd className="text-2xl font-bold text-slate-900">{counts.data.map.get(s) ?? 0}</dd>
                </div>
              ))}
            </dl>
          ))}
        <p className="mt-4 text-xs text-slate-500">
          Spending, income and site updates will appear here as those modules are completed.
        </p>
      </Card>
    </>
  );
}
