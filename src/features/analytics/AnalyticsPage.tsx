import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, OctagonAlert } from 'lucide-react';
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Alert, Card, EmptyState, PageHeader, SelectField, Spinner, cx } from '../../components/ui';
import { formatDate, formatINR, todayIST } from '../../lib/format';
import { compactINR, shortMonth } from '../../lib/money-display';
import { evaluateCategoryModel } from '../../lib/ml/categoryModel';
import { forecast, MIN_FORECAST_MONTHS, MIN_GROUP } from '../../lib/ml/stats';
import { useAsync } from '../../lib/useAsync';
import { categoryLabel } from '../finance/constants';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { addMonths, findUnusual, isSpend, loadDataset, monthlySpend, projectCosts, vendorPareto, type Dataset, type Projection } from './data';

const tick = { fontSize: 12, fill: 'var(--chart-tick)' };
const tooltipStyle = {
  contentStyle: { background: 'var(--color-surface)', border: '1px solid var(--color-slate-200)', borderRadius: 10, fontSize: 13 },
  labelStyle: { color: 'var(--color-slate-900)', fontWeight: 600 },
  itemStyle: { color: 'var(--color-slate-700)' },
};
const pct = (share: number) => `${Math.round(share * 100)}%`;

export function AnalyticsPage() {
  const { current, can } = useWorkspace();
  const businessId = current?.businessId ?? '';
  const [project, setProject] = useState('');
  const data = useAsync(() => loadDataset(businessId), [businessId]);
  const scoped = useMemo<Dataset | null>(() => {
    if (data.status !== 'ready') return null;
    if (!project) return data.data;
    return { ...data.data, entries: data.data.entries.filter((e) => e.project_id === project), summaries: data.data.summaries.filter((s) => s.project_id === project) };
  }, [data, project]);

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Forecasts and checks worked out from your approved records."
        actions={
          data.status === 'ready' && (
            <SelectField label="Project" value={project} onChange={(e) => setProject(e.target.value)} className="w-56">
              <option value="">All projects</option>
              {data.data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
          )
        }
      />
      {data.status === 'loading' && <Spinner label="Crunching the numbers…" />}
      {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
      {scoped && scoped.entries.length === 0 && (
        <EmptyState title="Nothing to analyse yet">Analytics fill in as expenses are recorded and approved.</EmptyState>
      )}
      {scoped && scoped.entries.length > 0 && (
        <div className="space-y-6">
          <ForecastCard data={scoped} />
          {can('finance.view_budget') && <CostCard data={scoped} />}
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <UnusualCard data={scoped} />
            <VendorCard data={scoped} />
          </div>
          <ModelCard data={scoped} />
        </div>
      )}
    </>
  );
}

function Section({ title, subtitle, how, children }: { title: string; subtitle: string; how: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>
      <div className="mt-4">{children}</div>
      <details className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600">
        <summary className="cursor-pointer font-medium text-link">How this is worked out</summary>
        <p className="mt-2 max-w-prose">{how}</p>
      </details>
    </Card>
  );
}

const Quiet = ({ children }: { children: ReactNode }) => <p className="text-sm text-slate-600">{children}</p>;

function ForecastCard({ data }: { data: Dataset }) {
  const today = todayIST();
  const series = useMemo(() => monthlySpend(data.entries, today), [data, today]);
  const result = useMemo(() => forecast(series.map((s) => s.value)), [series]);
  const how =
    'Three models predict each past month using only the months before it. The one with the smallest average error makes the forecast. The shaded range covers roughly 80% of outcomes if future errors look like past ones. The current month is left out of the training data because it is not finished.';
  const title = 'Spending forecast';
  if (!result) {
    return (
      <Section title={title} subtitle="Approved spending for the next three months" how={how}>
        <Quiet>
          A forecast needs {MIN_FORECAST_MONTHS} complete months of approved spending. You have {series.length} so far.
        </Quiet>
      </Section>
    );
  }
  const month = today.slice(0, 7);
  const last = series[series.length - 1]!;
  const rows: Array<{ month: string; actual?: number; estimate?: number; range?: [number, number] }> = [
    ...series.map((s) => ({ month: shortMonth(s.month), actual: s.value, ...(s === last && { estimate: s.value, range: [s.value, s.value] as [number, number] }) })),
    ...result.points.map((p, i) => ({ month: shortMonth(addMonths(month, i)), estimate: p.value, range: [p.low, p.high] as [number, number] })),
  ];
  const sum = result.points.reduce((s, p) => s + p.value, 0);
  return (
    <Section title={title} subtitle={`About ${compactINR(sum)} over ${shortMonth(month)} to ${shortMonth(addMonths(month, 2))}, using ${result.explain}`} how={how}>
      <div className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
        <Key swatch={<span className="h-0.5 w-5 bg-[var(--chart-1)]" />}>Actual</Key>
        <Key swatch={<span className="w-5 border-t-2 border-dashed border-[var(--chart-1)]" />}>Forecast</Key>
        <Key swatch={<span className="h-3 w-5 bg-[var(--chart-1)] opacity-15" />}>Likely range</Key>
      </div>
      <div className="h-72" role="img" aria-label="Line chart of monthly approved spending with a three-month forecast; the forecast values are in the table below">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="month" tick={tick} axisLine={false} tickLine={false} minTickGap={16} />
            <YAxis tickFormatter={compactINR} tick={tick} axisLine={false} tickLine={false} width={60} />
            <Tooltip
              {...tooltipStyle}
              formatter={(v, name) => [Array.isArray(v) ? `${compactINR(Number(v[0]))} to ${compactINR(Number(v[1]))}` : compactINR(Number(v)), name]}
            />
            <Area dataKey="range" name="Likely range" fill="var(--chart-1)" fillOpacity={0.12} stroke="none" activeDot={false} isAnimationActive={false} />
            <Line dataKey="actual" name="Actual" stroke="var(--chart-1)" strokeWidth={2} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
            <Line dataKey="estimate" name="Forecast" stroke="var(--chart-1)" strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 grid gap-x-12 gap-y-6 md:grid-cols-2">
        <Table head={['Month', 'Estimate', 'Likely range']} rows={result.points.map((p, i) => [shortMonth(addMonths(month, i)), compactINR(p.value), `${compactINR(p.low)} to ${compactINR(p.high)}`])} />
        <Table head={[`Model (tested on ${result.testedMonths} months)`, 'Average error']} rows={result.scores.map((s, i) => [`${s.model}${i === 0 ? ' (used)' : ''}`, compactINR(s.mae)])} />
      </div>
    </Section>
  );
}

function Key({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      {swatch} {children}
    </span>
  );
}

/** First column text, the rest right-aligned numbers. */
function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <table className="h-fit w-full text-sm">
      <thead className="text-left text-xs text-slate-500">
        <tr>
          {head.map((h, i) => (
            <th key={h} className={cx('py-1.5 font-medium', i > 0 && 'pl-3 text-right')}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 tabular-nums">
        {rows.map((r) => (
          <tr key={r[0]}>
            {r.map((c, i) => (
              <td key={i} className={cx('py-2', i > 0 && 'pl-3 text-right')}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const STATE = {
  over: { label: 'Over budget', icon: OctagonAlert, text: 'text-red-700', bar: 'bg-red-600' },
  risk: { label: 'At risk', icon: AlertTriangle, text: 'text-amber-800', bar: 'bg-amber-500' },
  ok: { label: 'On track', icon: CheckCircle2, text: 'text-emerald-700', bar: 'bg-[var(--chart-1)]' },
} as const;

function CostCard({ data }: { data: Dataset }) {
  const rows = projectCosts(data, todayIST());
  return (
    <Section
      title="Project cost projection"
      subtitle="Budget used compared with time passed, for active projects"
      how="Projected cost = spent so far ÷ share of the schedule that has passed. It assumes spending is even across the project, so early on (heavy foundation work, for example) it can read high. A project is at risk when 90% of its budget is used, or when the projection is more than 10% over budget. Projections start once 10% of the schedule has passed."
    >
      {rows.length === 0 ? (
        <Quiet>No active project has a budget yet. Set one on the project page to see its projection.</Quiet>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((p) => (
            <ProjectionRow key={p.id} p={p} />
          ))}
        </ul>
      )}
    </Section>
  );
}

function ProjectionRow({ p }: { p: Projection }) {
  const s = STATE[p.state];
  return (
    <li className="grid gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0 md:grid-cols-[1fr_1.4fr_auto] md:items-center">
      <div>
        <Link to={`/projects/${p.id}`} className="font-semibold text-slate-900 hover:underline">
          {p.name}
        </Link>
        <p className={cx('mt-0.5 flex items-center gap-1 text-sm font-medium', s.text)}>
          <s.icon className="size-4" aria-hidden /> {s.label}
        </p>
      </div>
      <div>
        <div className="relative h-2.5 rounded-full bg-slate-200" role="img" aria-label={`${pct(p.spentShare)} of budget used${p.timeShare === null ? '' : `, ${pct(p.timeShare)} of time passed`}`}>
          <div className={cx('h-full rounded-full', s.bar)} style={{ width: `${Math.min(100, p.spentShare * 100)}%` }} />
          {p.timeShare !== null && <span className="absolute -top-1 h-4.5 w-0.5 -translate-x-1/2 bg-slate-900 ring-2 ring-surface" style={{ left: `${p.timeShare * 100}%` }} />}
        </div>
        <p className="mt-2 text-xs text-slate-600">
          {pct(p.spentShare)} of budget used. {p.timeShare === null ? 'Add start and end dates to compare with time.' : `${pct(p.timeShare)} of time passed (marker).`}
        </p>
      </div>
      <dl className="flex gap-6 text-sm md:text-right">
        <div>
          <dt className="text-xs text-slate-500">Budget</dt>
          <dd className="font-medium">{compactINR(p.budget)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Projected</dt>
          <dd className="font-semibold">{p.projected === null ? '-' : compactINR(p.projected)}</dd>
        </div>
      </dl>
    </li>
  );
}

function UnusualCard({ data }: { data: Dataset }) {
  const flags = useMemo(() => findUnusual(data.entries), [data]);
  return (
    <Section
      title="Entries to double-check"
      subtitle="Unusually large amounts and possible duplicates"
      how={`Each amount is compared with the median of its category on a log scale, using the median absolute deviation. Scores above 3.5 are listed. Categories need at least ${MIN_GROUP} entries. Duplicates are bills from the same vendor, on the same project, for the same amount within seven days. A listed entry is not necessarily wrong.`}
    >
      {flags.length === 0 ? (
        <Quiet>Nothing stands out.</Quiet>
      ) : (
        <ul className="divide-y divide-slate-100">
          {flags.slice(0, 6).map((f) => (
            <li key={`${f.reason}${f.entry.id}`}>
              <Link to={`/finance/${f.entry.id}`} className="-mx-2 flex items-start justify-between gap-3 rounded-lg px-2 py-2.5 text-sm hover:bg-slate-50">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-slate-900">{f.entry.description}</span>
                  <span className="mt-0.5 block text-xs text-slate-600">
                    {`${formatDate(f.entry.transaction_date)}: `}
                    {f.reason === 'high'
                      ? `${f.times!.toFixed(1)}× the usual ${categoryLabel(f.entry.category).toLowerCase()} amount of ${compactINR(f.typical!)}`
                      : `same vendor and amount as a bill on ${formatDate(f.twin!.transaction_date)}`}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatINR(f.entry.amount)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {flags.length > 6 && <p className="mt-2 text-xs text-slate-500">Showing 6 of {flags.length}.</p>}
    </Section>
  );
}

function VendorCard({ data }: { data: Dataset }) {
  const rows = useMemo(() => vendorPareto(data.entries), [data]);
  const core = rows.filter((r) => r.tier === 'A').length;
  const top = rows.slice(0, 8);
  return (
    <Section
      title="Vendor dependence"
      subtitle={rows.length ? `${core} of ${rows.length} ${rows.length === 1 ? 'vendor' : 'vendors'} ${core === 1 ? 'accounts' : 'account'} for about 80% of vendor spending` : 'Approved spending by vendor'}
      how="Pareto (ABC) analysis: vendors are ranked by approved spending and their shares added up. Class A covers the first 80%, B the next 15% and C the rest. Relying on very few vendors gives bargaining power but adds supply risk."
    >
      {rows.length === 0 ? (
        <Quiet>No approved expenses are linked to a vendor yet.</Quiet>
      ) : (
        <>
          <div style={{ height: top.length * 34 + 28 }} role="img" aria-label="Bar chart of approved spending by vendor; the same data is in the table below">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={top} margin={{ left: 0, right: 12 }}>
                <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
                <XAxis type="number" tickFormatter={compactINR} tick={tick} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={140} tick={{ ...tick, fill: 'var(--chart-label)' }} tickFormatter={(n: string) => (n.length > 18 ? `${n.slice(0, 17)}…` : n)} axisLine={false} tickLine={false} />
                <Tooltip {...tooltipStyle} cursor={{ fill: 'var(--chart-cursor)' }} formatter={(v) => [compactINR(Number(v)), 'Approved']} />
                <Bar dataKey="value" fill="var(--chart-1)" radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium text-link">Show as a table</summary>
            <Table head={['Vendor', 'Class', 'Amount', 'Running share']} rows={rows.map((r) => [r.name, r.tier, compactINR(r.value), pct(r.cumulative)])} />
          </details>
        </>
      )}
    </Section>
  );
}

function ModelCard({ data }: { data: Dataset }) {
  const score = useMemo(() => evaluateCategoryModel(data.entries.filter(isSpend)), [data]);
  return (
    <Section
      title="Category suggestions: how accurate?"
      subtitle="The model that suggests a category when someone types a new expense"
      how="A Naive Bayes classifier learns which words go with each category, starting from a built-in construction word list and adding your approved entries. For this test the entries are split into five parts; each part is predicted by a model trained on the other four. The baseline always answers with the most common category. The model stays silent when it is less than 40% sure."
    >
      {!score ? (
        <Quiet>The accuracy test needs at least 20 approved expenses. Suggestions already work from the built-in word list.</Quiet>
      ) : (
        <dl className="grid gap-4 sm:grid-cols-3">
          <Stat label="Correct when it answers" value={score.answered ? pct(score.correct / score.answered) : '-'} note={`${score.correct} of ${score.answered} suggestions`} />
          <Stat label="Gives an answer" value={pct(score.answered / score.tested)} note={`${score.answered} of ${score.tested} expenses`} />
          <Stat label="Baseline accuracy" value={pct(score.baselineCorrect / score.tested)} note="Always picking the most common" />
        </dl>
      )}
    </Section>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold text-slate-900">{value}</dd>
      <dd className="text-xs text-slate-500">{note}</dd>
    </div>
  );
}
