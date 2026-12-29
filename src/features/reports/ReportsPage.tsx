import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Alert, Card, PageHeader, SelectField, Spinner, TextField } from '../../components/ui';
import { financialYear, formatINR } from '../../lib/format';
import { compactINR, shortMonth } from '../../lib/money-display';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { categoryLabel, percent, toPaise } from '../finance/constants';
import { buildSpendingInsights } from './insights';

// Categorical slots 1-2; the values for light and dark are in index.css.
const SERIES_EXPENSE = 'var(--chart-1)';
const SERIES_INCOME = 'var(--chart-2)';
const tooltipStyle = {
  contentStyle: { background: 'var(--color-surface)', border: '1px solid var(--color-slate-200)', borderRadius: 10, fontSize: 13 },
  labelStyle: { color: 'var(--color-slate-900)', fontWeight: 600 },
  itemStyle: { color: 'var(--color-slate-700)' },
};

export function ReportsPage() {
  const { current, can } = useWorkspace();
  const businessId = current?.businessId ?? '';
  const fy = financialYear();
  const [from, setFrom] = useState(fy.from);
  const [to, setTo] = useState(fy.to);
  const [project, setProject] = useState('');
  const canSeeBudget = can('finance.view_budget');

  const data = useAsync(async () => {
    const client = db();
    const pid = project || undefined;
    const [summaries, categories, months, vendors] = await Promise.all([
      client.rpc('project_financial_summaries', { p_business_id: businessId }),
      client.rpc('expense_totals_by_category', { p_business_id: businessId, p_from: from, p_to: to, ...(pid && { p_project_id: pid }) }),
      client.rpc('monthly_totals', { p_business_id: businessId, p_from: from, p_to: to, ...(pid && { p_project_id: pid }) }),
      client.rpc('vendor_balances', { p_business_id: businessId }),
    ]);
    return { summaries: must(summaries), categories: must(categories), months: must(months), vendors: must(vendors) };
  }, [businessId, from, to, project]);
  const insights =
    data.status === 'ready'
      ? buildSpendingInsights(
          data.data.months,
          data.data.categories,
          data.data.summaries.filter((summary) => !project || summary.project_id === project),
          from,
          to,
        )
      : [];

  return (
    <>
      <PageHeader title="Reports" description="All figures are calculated from approved expenses and recorded income." />

      <Card className="mb-6">
        <div className="grid gap-3 sm:grid-cols-4">
          <TextField label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <TextField label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <SelectField label="Project (charts)" value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">All projects</option>
            {data.status === 'ready' &&
              data.data.summaries.map((s) => (
                <option key={s.project_id} value={s.project_id}>
                  {s.project_name}
                </option>
              ))}
          </SelectField>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setFrom(fy.from);
                setTo(fy.to);
              }}
              className="min-h-11 rounded-lg px-3 text-sm font-medium text-link hover:bg-brand-50"
            >
              Current {fy.label}
            </button>
          </div>
        </div>
      </Card>

      {data.status === 'loading' && <Spinner />}
      {data.status === 'error' && <Alert tone="error">{data.error}</Alert>}
      {data.status === 'ready' && (
        <div className="space-y-6">
          <Card>
            <h2 className="font-semibold">Spending insights</h2>
            <p className="mt-1 text-xs text-slate-500">
              Explainable checks on approved expenses. These are threshold-based signals, not forecasts or AI-generated recommendations.
            </p>
            {insights.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {insights.map((insight) => (
                  <li
                    key={insight.id}
                    className={`rounded-lg px-3 py-2 text-sm ${
                      insight.tone === 'warning' ? 'bg-amber-50 text-amber-900' : 'bg-sky-50 text-sky-900'
                    }`}
                  >
                    {insight.message}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                No threshold-based signals for this selection. Spend-spike checks need four complete months; budget alerts are shown only when you can view budgets.
              </p>
            )}
          </Card>

          <Card>
            <h2 className="font-semibold">Projects: budget and spending (all time)</h2>
            <p className="mt-1 text-xs text-slate-500">
              Spent = approved expenses. Pending = awaiting approval (not yet counted). Paid = payments recorded against approved expenses.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Project</th>
                    {canSeeBudget && <th className="py-2 pr-3 text-right font-medium">Budget</th>}
                    <th className="py-2 pr-3 text-right font-medium">Spent</th>
                    <th className="py-2 pr-3 text-right font-medium">Pending</th>
                    <th className="py-2 pr-3 text-right font-medium">Paid</th>
                    <th className="py-2 pr-3 text-right font-medium">Income</th>
                    {canSeeBudget && <th className="py-2 text-right font-medium">Remaining</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {data.data.summaries.map((s) => {
                    const used = s.budget ? percent(s.approved_expenses, s.budget) : null;
                    const over = s.remaining_budget !== null && toPaise(s.remaining_budget) < 0n;
                    return (
                      <tr key={s.project_id}>
                        <td className="py-2 pr-3">
                          <Link to={`/projects/${s.project_id}`} className="font-medium text-slate-900 hover:underline">
                            {s.project_name}
                          </Link>
                        </td>
                        {canSeeBudget && <td className="py-2 pr-3 text-right">{s.budget ? formatINR(s.budget) : '-'}</td>}
                        <td className="py-2 pr-3 text-right">
                          {formatINR(s.approved_expenses)}
                          {used !== null && <span className="block text-xs text-slate-500">{used}% of budget</span>}
                        </td>
                        <td className="py-2 pr-3 text-right text-slate-600">{formatINR(s.pending_expenses)}</td>
                        <td className="py-2 pr-3 text-right text-slate-600">{formatINR(s.paid_expenses)}</td>
                        <td className="py-2 pr-3 text-right">{formatINR(s.income)}</td>
                        {canSeeBudget && (
                          <td className={`py-2 text-right font-semibold ${over ? 'text-red-700' : ''}`}>
                            {s.remaining_budget ? formatINR(s.remaining_budget) : '-'}
                            {over && <span className="block text-xs font-normal">Over budget</span>}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {data.data.summaries.length === 0 && <p className="py-4 text-sm text-slate-500">No projects yet.</p>}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="font-semibold">Spending by category</h2>
              <p className="text-xs text-slate-500">Approved expenses, selected period</p>
              {data.data.categories.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No approved expenses in this period.</p>
              ) : (
                <>
                  <div className="mt-3 h-64" role="img" aria-label="Bar chart of approved expenses by category; the same data is in the table below">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        layout="vertical"
                        data={data.data.categories.map((c) => ({ name: categoryLabel(c.category), value: Number(c.total), label: formatINR(c.total) }))}
                        margin={{ left: 8, right: 16 }}
                      >
                        <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
                        <XAxis type="number" tickFormatter={compactINR} tick={{ fontSize: 12, fill: 'var(--chart-tick)' }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12, fill: 'var(--chart-label)' }} axisLine={false} tickLine={false} />
                        <Tooltip {...tooltipStyle} cursor={{ fill: 'var(--chart-cursor)' }} formatter={(_v, _n, item) => [item.payload.label, 'Spent']} />
                        <Bar dataKey="value" fill={SERIES_EXPENSE} radius={[0, 4, 4, 0]} barSize={16} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <table className="mt-3 w-full text-sm">
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {data.data.categories.map((c) => (
                        <tr key={c.category}>
                          <td className="py-1.5">{categoryLabel(c.category)}</td>
                          <td className="py-1.5 text-right text-slate-500">{c.entry_count} entries</td>
                          <td className="py-1.5 text-right font-medium">{formatINR(c.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </Card>

            <Card>
              <h2 className="font-semibold">Monthly expenses and income</h2>
              <p className="text-xs text-slate-500">Approved expenses vs recorded income, selected period</p>
              {data.data.months.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No entries in this period.</p>
              ) : (
                <>
                  <div className="mt-3 h-64" role="img" aria-label="Grouped bar chart of monthly expenses and income; the same data is in the table below">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.data.months.map((m) => ({
                          month: shortMonth(m.month),
                          Expenses: Number(m.expenses),
                          Income: Number(m.income),
                          expensesLabel: formatINR(m.expenses),
                          incomeLabel: formatINR(m.income),
                        }))}
                        barGap={2}
                      >
                        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                        <XAxis dataKey="month" tick={{ fontSize: 12, fill: 'var(--chart-tick)' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={compactINR} tick={{ fontSize: 12, fill: 'var(--chart-tick)' }} axisLine={false} tickLine={false} width={56} />
                        <Tooltip
                          {...tooltipStyle}
                          cursor={{ fill: 'var(--chart-cursor)' }}
                          formatter={(_v, name, item) => [name === 'Expenses' ? item.payload.expensesLabel : item.payload.incomeLabel, name]}
                        />
                        <Legend iconType="square" formatter={(name) => <span className="text-slate-700">{name}</span>} wrapperStyle={{ fontSize: 12, color: 'var(--chart-label)' }} />
                        <Bar dataKey="Expenses" fill={SERIES_EXPENSE} radius={[4, 4, 0, 0]} maxBarSize={18} />
                        <Bar dataKey="Income" fill={SERIES_INCOME} radius={[4, 4, 0, 0]} maxBarSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <table className="mt-3 w-full text-sm">
                    <thead className="text-left text-xs text-slate-500">
                      <tr>
                        <th className="py-1 font-medium">Month</th>
                        <th className="py-1 text-right font-medium">Expenses</th>
                        <th className="py-1 text-right font-medium">Income</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {data.data.months.map((m) => (
                        <tr key={m.month}>
                          <td className="py-1.5">{shortMonth(m.month)}</td>
                          <td className="py-1.5 text-right">{formatINR(m.expenses)}</td>
                          <td className="py-1.5 text-right">{formatINR(m.income)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </Card>
          </div>

          <Card>
            <h2 className="font-semibold">Vendor balances (current)</h2>
            <p className="mt-1 text-xs text-slate-500">Opening balance (entered manually) + approved expenses − payments.</p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Vendor</th>
                    <th className="py-2 pr-3 text-right font-medium">Opening</th>
                    <th className="py-2 pr-3 text-right font-medium">Approved</th>
                    <th className="py-2 pr-3 text-right font-medium">Paid</th>
                    <th className="py-2 text-right font-medium">Balance owed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {data.data.vendors
                    .filter((v) => v.is_active || toPaise(v.balance) !== 0n)
                    .sort((a, b) => (toPaise(b.balance) > toPaise(a.balance) ? 1 : -1))
                    .map((v) => (
                      <tr key={v.vendor_id}>
                        <td className="py-2 pr-3">
                          <Link to={`/vendors/${v.vendor_id}`} className="font-medium hover:underline">
                            {v.vendor_name}
                          </Link>
                        </td>
                        <td className="py-2 pr-3 text-right text-slate-600">{formatINR(v.opening_balance)}</td>
                        <td className="py-2 pr-3 text-right text-slate-600">{formatINR(v.approved_expenses)}</td>
                        <td className="py-2 pr-3 text-right text-slate-600">{formatINR(v.payments)}</td>
                        <td className={`py-2 text-right font-semibold ${toPaise(v.balance) > 0n ? 'text-amber-700' : ''}`}>{formatINR(v.balance)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {data.data.vendors.length === 0 && <p className="py-4 text-sm text-slate-500">No vendors yet.</p>}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
