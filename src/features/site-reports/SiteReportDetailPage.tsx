import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Attachments } from '../../components/Attachments';
import { Alert, Button, Card, EmptyState, PageHeader, Spinner } from '../../components/ui';
import { friendlyError } from '../../lib/errors';
import { formatDate, todayIST } from '../../lib/format';
import { db } from '../../lib/supabase';
import { useAsync } from '../../lib/useAsync';
import { useAuth } from '../auth/AuthProvider';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { SiteReportForm } from './SiteReportForm';
import { canStillEdit, WEATHER } from './shared';

export function SiteReportDetailPage() {
  const { reportId = '' } = useParams();
  const location = useLocation();
  const { current, can } = useWorkspace();
  const { session } = useAuth();
  const businessId = current?.businessId ?? '';
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    (location.state as { created?: boolean } | null)?.created
      ? { tone: 'success', text: 'Report submitted. Add site photos below.' }
      : null,
  );

  const report = useAsync(async () => {
    const { data, error } = await db()
      .from('site_updates')
      .select(
        'id, project_id, report_date, work_completed, work_planned, blockers, observations, weather, workers_count, author_id, created_at, updated_at, project:projects(name), author:profiles!site_updates_author_id_fkey(full_name, email)',
      )
      .eq('id', reportId)
      .eq('business_id', businessId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }, [reportId, businessId]);

  if (report.status === 'loading') return <Spinner />;
  if (report.status === 'error') return <Alert tone="error">{report.error}</Alert>;
  if (!report.data) {
    return (
      <EmptyState title="Report not found">
        <Link to="/site-reports" className="text-amber-700 hover:underline">
          Back to site reports
        </Link>
      </EmptyState>
    );
  }
  const r = report.data;
  const isAuthor = r.author_id === session?.user.id;
  const editable = isAuthor && can('site_updates.create') && canStillEdit(r.report_date, todayIST());

  return (
    <>
      <Link to="/site-reports" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> Site reports
      </Link>
      <PageHeader
        title={`${r.project?.name} · ${formatDate(r.report_date)}`}
        description={`Filed by ${r.author?.full_name || r.author?.email}`}
        actions={
          editable &&
          !editing && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Edit report
            </Button>
          )
        }
      />
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          {editing ? (
            <SiteReportForm
              initial={r}
              submitLabel="Save changes"
              onCancel={() => setEditing(false)}
              onSubmit={async (v) => {
                const { error } = await db().rpc('update_site_update', {
                  p_site_update_id: r.id,
                  p_work_completed: v.work_completed,
                  p_work_planned: v.work_planned as string,
                  p_blockers: v.blockers as string,
                  p_observations: v.observations as string,
                  p_weather: v.weather as string,
                  p_workers_count: v.workers_count as number,
                });
                if (error) return friendlyError(error);
                setEditing(false);
                setMessage({ tone: 'success', text: 'Report updated.' });
                report.reload();
                return null;
              }}
            />
          ) : (
            <dl className="space-y-4 text-sm">
              <Section label="Work completed">{r.work_completed}</Section>
              {r.work_planned && <Section label="Planned next">{r.work_planned}</Section>}
              {r.blockers && (
                <div className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-200">
                  <dt className="font-semibold text-amber-900">Blockers</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-amber-900">{r.blockers}</dd>
                </div>
              )}
              {r.observations && <Section label="Observations / safety">{r.observations}</Section>}
              <div className="flex flex-wrap gap-6">
                <Section label="Workers on site">{r.workers_count ?? '-'}</Section>
                <Section label="Weather">{r.weather ? (WEATHER[r.weather] ?? r.weather) : '-'}</Section>
              </div>
            </dl>
          )}
          {isAuthor && !editable && <p className="mt-4 text-xs text-slate-500">Reports can be edited until the day after the report date.</p>}
        </Card>
        <Card>
          <Attachments
            title="Site photos"
            filter={{ column: 'site_update_id', value: r.id }}
            target={{ documentType: 'photo', siteUpdateId: r.id }}
            canUpload={can('documents.upload')}
            emptyText="No photos yet."
          />
        </Card>
      </div>
    </>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-slate-900">{children}</dd>
    </div>
  );
}
