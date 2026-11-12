import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Alert, Card, PageHeader, SelectField, Spinner, TextField } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { todayIST } from '../../lib/format';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { formField } from '../projects/shared';
import { SiteReportForm } from './SiteReportForm';
import { earliestReportDate } from './shared';

export function NewSiteReportPage() {
  const [params] = useSearchParams();
  const { current, can } = useWorkspace();
  const navigate = useNavigate();
  const businessId = current?.businessId ?? '';
  const [requestId] = useState(() => crypto.randomUUID());
  const today = todayIST();

  const projects = useAsync(
    async () => must(await db().from('projects').select('id, name').eq('business_id', businessId).neq('status', 'archived').order('name')),
    [businessId],
  );

  if (!can('site_updates.create')) return <Alert tone="error">You do not have permission to file site reports.</Alert>;

  return (
    <>
      <Link to="/site-reports" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> Site reports
      </Link>
      <PageHeader title="Daily site report" description="You can add photos on the next screen." />
      <Card className="max-w-2xl">
        {projects.status === 'loading' && <Spinner />}
        {projects.status === 'error' && <Alert tone="error">{projects.error}</Alert>}
        {projects.status === 'ready' && projects.data.length === 0 && (
          <Alert tone="warning">You are not assigned to any open project. Ask the CEO to assign you.</Alert>
        )}
        {projects.status === 'ready' && projects.data.length > 0 && (
          <SiteReportForm
            submitLabel="Submit report"
            validateExtra={(f) => {
              const e: Record<string, string> = {};
              if (!formField(f, 'project_id')) e.project_id = 'Choose a project';
              const d = formField(f, 'report_date');
              if (!d || d > today || d < earliestReportDate(today)) e.report_date = 'Choose a date within the last 7 days';
              return e;
            }}
            onSubmit={async (v, f) => {
              if (!navigator.onLine) return 'You are offline. This report has NOT been saved. Try again when you are back online.';
              const { data, error } = await db().rpc('create_site_update', {
                p_project_id: formField(f, 'project_id'),
                p_report_date: formField(f, 'report_date'),
                p_work_completed: v.work_completed,
                p_client_request_id: requestId,
                p_work_planned: v.work_planned as string,
                p_blockers: v.blockers as string,
                p_observations: v.observations as string,
                p_weather: v.weather as string,
                p_workers_count: v.workers_count as number,
              });
              if (error) {
                return /duplicate key/.test(error.message)
                  ? 'You already filed a report for this project on this date. Open it from the list to edit it.'
                  : friendlyError(error);
              }
              navigate(`/site-reports/${data}`, { replace: true, state: { created: true } });
              return null;
            }}
          >
            <SelectField
              label="Project"
              name="project_id"
              defaultValue={params.get('project') ?? (projects.data.length === 1 ? projects.data[0]!.id : '')}
              className="sm:col-span-2"
            >
              <option value="" disabled>
                Choose a project
              </option>
              {projects.data.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
            <TextField label="Report date" name="report_date" type="date" defaultValue={today} max={today} min={earliestReportDate(today)} />
          </SiteReportForm>
        )}
      </Card>
    </>
  );
}
