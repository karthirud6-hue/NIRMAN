import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, ClipboardList, Info, MessageSquareText, Plus } from 'lucide-react';
import { Elevation } from '../../components/Brand';
import { Alert, Card, Spinner, cx } from '../../components/ui';
import { financialYear, formatDate, formatINR, todayIST } from '../../lib/format';
import { compactINR, shortMonth } from '../../lib/money-display';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { addMonths } from '../analytics/data';
import { fromPaise, percent, toPaise } from '../finance/constants';
import { STATUS_LABEL, type ProjectStatus } from '../projects/shared';
import { buildSpendingInsights } from '../reports/insights';
import { useWorkspace } from '../workspace/WorkspaceProvider';

const SHOWN: ProjectStatus[] = ['active', 'planning', 'on_hold', 'completed'];

export function HomePage() {
  const { current, can } = useWorkspace();
  const businessId = current?.businessId ?? '';
  const seesMoney = can('reports.view') || can('finance.view_all');
  if (!current) return null;

  return (
    <div className="space-y-6">
      <section className="drafting-grid relative overflow-hidden rounded-2xl bg-ink p-6 text-white ring-1 ring-ink-line sm:p-8">
        <Elevation className="pointer-events-none absolute right-2 -bottom-10 hidden h-64 text-white/45 md:block" />
        <p className="text-sm text-white/75">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}
        </p>
        <h1 className="mt-1 max-w-xl text-3xl font-bold sm:text-4xl">{current.businessName}</h1>
        <p className="mt-1 text-sm text-white/75">{current.roleName}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {can('finance.create_expense') && (
            <HeroLink to="/finance/new?type=expense" icon={<Plus className="size-4" aria-hidden />} strong>
              Add expense
            </HeroLink>
          )}
          {can('site_updates.create') && (
            <HeroLink to="/site-reports/new" icon={<ClipboardList className="size-4" aria-hidden />}>
              Today's site report
            </HeroLink>
          )}
          {can('finance.view_all') && (
            <HeroLink to="/assistant" icon={<MessageSquareText className="size-4" aria-hidden />}>
              Ask the assistant
            </HeroLink>
          )}
        </div>
      </section>

      {seesMoney && <MoneyOverview businessId={businessId} />}
      <div className={cx('grid gap-6', can('site_updates.view') && 'lg:grid-cols-2')}>
        <ProjectCounts businessId={businessId} />
        {can('site_updates.view') && <RecentReports businessId={businessId} />}
      </div>
    </div>
  );
}

function HeroLink({ to, icon, strong, children }: { to: string; icon: ReactNode; strong?: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      className={cx('inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold', strong ? 'bg-marigold text-[#0b2a42] hover:bg-[#ffc04a]' : 'bg-ink-line text-white hover:bg-[#28587f]')}
    >
      {icon} {children}
    </Link>
  );
}

function SectionHead({ title, to, link }: { title: string; to?: string; link?: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {to && (
        <Link to={to} className="flex items-center gap-1 text-sm font-medium text-link hover:underline">
          {link} <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}

function MoneyOverview({ businessId }: { businessId: string }) {
  const { can } = useWorkspace();
  const fy = financialYear();
  const today = todayIST();
  const thisMonth = today.slice(0, 7);
  const firstBar = addMonths(thisMonth, -5);
  // The chart always shows six months, which early in April reaches into the previous year.
  const loadFrom = `${firstBar}-01` < fy.from ? `${firstBar}-01` : fy.from;

  const data = useAsync(async () => {
    const client = db();
    const [months, summaries, categories, vendors] = await Promise.all([
      client.rpc('monthly_totals', { p_business_id: businessId, p_from: loadFrom, p_to: fy.to }),
      client.rpc('project_financial_summaries', { p_business_id: businessId }),
      client.rpc('expense_totals_by_category', { p_business_id: businessId, p_from: fy.from, p_to: fy.to }),
      client.rpc('vendor_balances', { p_business_id: businessId }),
    ]);
    return { months: must(months), summaries: must(summaries), categories: must(categories), vendors: must(vendors) };
  }, [businessId, loadFrom, fy.from, fy.to]);

  if (data.status === 'loading') return <Spinner />;
  if (data.status === 'error') return <Alert tone="error">{data.error}</Alert>;

  const { months, summaries, categories, vendors } = data.data;
  const sum = (values: string[]) => fromPaise(values.reduce((s, v) => s + toPaise(v), 0n));
  const fyMonths = months.filter((m) => m.month >= fy.from);
  const owed = vendors.filter((v) => toPaise(v.balance) > 0n);
  const signals = buildSpendingInsights(fyMonths, categories, summaries, fy.from, fy.to);
  const bars = Array.from({ length: 6 }, (_, i) => {
    const month = addMonths(firstBar, i);
    return { month, spent: months.find((m) => m.month.startsWith(month))?.expenses ?? '0' };
  });
  const peak = Math.max(...bars.map((b) => Number(b.spent)));
  const budgets = summaries
    .filter((s) => s.budget && s.project_status === 'active')
    .map((s) => ({ ...s, used: percent(s.approved_expenses, s.budget!) ?? 0 }))
    .sort((a, b) => b.used - a.used)
    .slice(0, 5);

  return (
    <>
      <Card className="p-0! sm:p-0!">
        <dl className="grid grid-cols-2 lg:grid-cols-4">
          <Figure label={`Spent, ${fy.label}`} value={sum(fyMonths.map((m) => m.expenses))} to="/reports" />
          <Figure label={`Income, ${fy.label}`} value={sum(fyMonths.map((m) => m.income))} to="/reports" />
          <Figure label="Waiting for approval" value={sum(summaries.map((s) => s.pending_expenses))} to="/finance" />
          <Figure label="Owed to vendors" value={sum(owed.map((v) => v.balance))} to="/vendors" />
        </dl>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionHead title="Approved spending" {...(can('finance.view_all') && { to: '/analytics', link: 'Forecast' })} />
          {peak === 0 ? (
            <p className="text-sm text-slate-600">No approved spending in the last six months.</p>
          ) : (
            <ul className="flex h-52 items-end gap-2" aria-label="Approved spending, last six months">
              {bars.map((b) => (
                <li key={b.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 text-xs" title={`${shortMonth(b.month)}: ${formatINR(b.spent)}`}>
                  <span className="font-medium whitespace-nowrap text-slate-700">{compactINR(Number(b.spent))}</span>
                  <span
                    className={cx('w-full max-w-6 rounded-t bg-[var(--chart-1)]', b.month === thisMonth && 'opacity-50')}
                    style={{ height: `${(Number(b.spent) / peak) * 72}%`, minHeight: Number(b.spent) > 0 ? 2 : 0 }}
                  />
                  <span className="text-slate-500">{b.month === thisMonth ? 'So far' : shortMonth(b.month).split(' ')[0]}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <SectionHead title="Needs attention" />
          {signals.length === 0 ? (
            <p className="text-sm text-slate-600">No budget or spending alerts right now.</p>
          ) : (
            <ul className="space-y-3">
              {signals.slice(0, 4).map((s) => {
                const Icon = s.tone === 'warning' ? AlertTriangle : Info;
                return (
                  <li key={s.id} className="flex gap-3 text-sm text-slate-700">
                    <Icon className={cx('mt-0.5 size-4 shrink-0', s.tone === 'warning' ? 'text-amber-500' : 'text-link')} aria-hidden />
                    {s.message}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {budgets.length > 0 && (
        <Card>
          <SectionHead title="Budget used, active projects" />
          <ul className="space-y-4">
            {budgets.map((p) => (
              <li key={p.project_id} className="grid items-center gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[12rem_1fr_auto]">
                <Link to={`/projects/${p.project_id}`} className="truncate font-medium text-slate-900 hover:underline">
                  {p.project_name}
                </Link>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div className={cx('h-full rounded-full', p.used > 100 ? 'bg-red-600' : p.used >= 80 ? 'bg-amber-500' : 'bg-[var(--chart-1)]')} style={{ width: `${Math.min(100, p.used)}%` }} />
                </div>
                <span className="text-slate-600 tabular-nums sm:text-right">
                  {p.used}% of {compactINR(Number(p.budget))}
                  {p.used > 100 && ', over budget'}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function Figure({ label, value, to }: { label: string; value: string; to: string }) {
  return (
    <div className="border-slate-100 p-4 nth-[even]:border-l nth-[n+3]:border-t sm:p-6 lg:not-first:border-l lg:nth-[n+3]:border-t-0">
      <dt className="text-sm text-slate-600">
        <Link to={to} className="hover:underline">
          {label}
        </Link>
      </dt>
      <dd className="mt-1 text-2xl font-semibold text-slate-900 sm:text-3xl" title={formatINR(value)}>
        {compactINR(Number(value))}
      </dd>
    </div>
  );
}

function ProjectCounts({ businessId }: { businessId: string }) {
  const counts = useAsync(async () => {
    const rows = must(await db().from('projects').select('status').eq('business_id', businessId));
    const map = new Map<string, number>();
    for (const r of rows) map.set(r.status, (map.get(r.status) ?? 0) + 1);
    return { map, total: rows.length };
  }, [businessId]);
  return (
    <Card>
      <SectionHead title="Projects" to="/projects" link="View all" />
      {counts.status === 'loading' && <Spinner />}
      {counts.status === 'error' && <Alert tone="error">{counts.error}</Alert>}
      {counts.status === 'ready' &&
        (counts.data.total === 0 ? (
          <p className="text-sm text-slate-600">No projects yet.</p>
        ) : (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
            {SHOWN.map((s) => (
              <div key={s}>
                <dt className="text-sm text-slate-600">{STATUS_LABEL[s]}</dt>
                <dd className="text-2xl font-semibold text-slate-900">{counts.data.map.get(s) ?? 0}</dd>
              </div>
            ))}
          </dl>
        ))}
    </Card>
  );
}

function RecentReports({ businessId }: { businessId: string }) {
  const reports = useAsync(
    async () =>
      must(
        await db()
          .from('site_updates')
          .select('id, report_date, work_completed, blockers, project:projects(name)')
          .eq('business_id', businessId)
          .order('report_date', { ascending: false })
          .limit(3),
      ),
    [businessId],
  );
  return (
    <Card>
      <SectionHead title="Latest site reports" to="/site-reports" link="View all" />
      {reports.status === 'loading' && <Spinner />}
      {reports.status === 'error' && <Alert tone="error">{reports.error}</Alert>}
      {reports.status === 'ready' && reports.data.length === 0 && <p className="text-sm text-slate-600">No site reports yet.</p>}
      {reports.status === 'ready' && (
        <ul className="divide-y divide-slate-100">
          {reports.data.map((r) => (
            <li key={r.id}>
              <Link to={`/site-reports/${r.id}`} className="-mx-2 block rounded-lg px-2 py-2.5 text-sm hover:bg-slate-50">
                <span className="flex justify-between gap-3">
                  <span className="truncate font-medium text-slate-900">{r.project?.name}</span>
                  <span className="shrink-0 text-slate-500">{formatDate(r.report_date)}</span>
                </span>
                <span className="mt-0.5 line-clamp-1 text-slate-600">{r.work_completed}</span>
                {r.blockers && (
                  <span className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-800">
                    <AlertTriangle className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{r.blockers}</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
