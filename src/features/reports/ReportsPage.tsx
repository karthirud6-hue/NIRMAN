import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Alert, Card, PageHeader, SelectField, Spinner, TextField } from '../../components/ui';
import { financialYear, formatINR } from '../../lib/format';
import { db } from '../../lib/supabase';
import { must, useAsync } from '../../lib/useAsync';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { categoryLabel, percent, toPaise } from '../finance/constants';

// Validated categorical slots 1-2 (dataviz reference palette, light surface).
const SERIES_EXPENSE = '#2a78d6';
const SERIES_INCOME = '#eb6834';

/** Compact Indian axis labels: ₹1.2Cr, ₹45L, ₹12K (display only). */
function compactINR(n: number) {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1).replace(/\.0$/, '')}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(0)}K`;
  return `₹${n}`;
}

const monthLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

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
              className="min-h-11 rounded-lg px-3 text-sm font-medium text-amber-700 hover:bg-amber-50"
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
                        <CartesianGrid horizontal={false} stroke="#e2e8f0" />
                        <XAxis type="number" tickFormatter={compactINR} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                        <Tooltip cursor={{ fill: '#f1f5f9' }} formatter={(_v, _n, item) => [item.payload.label, 'Spent']} />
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
                          month: monthLabel(m.month),
                          Expenses: Number(m.expenses),
                          Income: Number(m.income),
                          expensesLabel: formatINR(m.expenses),
                          incomeLabel: formatINR(m.income),
                        }))}
                        barGap={2}
                      >
                        <CartesianGrid vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={compactINR} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={56} />
                        <Tooltip
                          cursor={{ fill: '#f1f5f9' }}
                          formatter={(_v, name, item) => [name === 'Expenses' ? item.payload.expensesLabel : item.payload.incomeLabel, name]}
                        />
                        <Legend iconType="square" wrapperStyle={{ fontSize: 12, color: '#334155' }} />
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
                          <td className="py-1.5">{monthLabel(m.month)}</td>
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
