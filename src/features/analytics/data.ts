import { db } from '../../lib/supabase';
import { must } from '../../lib/useAsync';
import { highOutliers, pareto } from '../../lib/ml/stats';
import { fromPaise, toPaise } from '../finance/constants';

export type Entry = {
  id: string;
  entry_type: string;
  category: string;
  amount: string;
  transaction_date: string;
  description: string;
  status: string;
  project_id: string;
  vendor_id: string | null;
  project: { name: string } | null;
  vendor: { name: string } | null;
};
export type Project = { id: string; name: string; status: string; start_date: string | null; end_date: string | null };
export type Summary = {
  project_id: string;
  project_name: string;
  project_status: string;
  budget: string | null;
  approved_expenses: string;
  pending_expenses: string;
  remaining_budget: string | null;
};
export type VendorBalance = { vendor_name: string; balance: string };
export type SiteUpdate = { id: string; report_date: string; blockers: string | null; workers_count: number | null; project_id: string; project: { name: string } | null };
export type Dataset = { entries: Entry[]; projects: Project[]; summaries: Summary[]; vendors: VendorBalance[]; siteUpdates: SiteUpdate[] };

const PAGE = 1000;

/** Supabase returns at most 1000 rows per request, so keep asking until a short page comes back. */
async function loadAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = must(await page(from, from + PAGE - 1));
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

/** Everything the models need. Row-level security limits it to what the signed-in user may see. */
export async function loadDataset(businessId: string): Promise<Dataset> {
  const client = db();
  const [entries, projects, summaries, vendors, siteUpdates] = await Promise.all([
    loadAll<Entry>((from, to) =>
      client
        .from('financial_entries')
        .select('id, entry_type, category, amount::text, transaction_date, description, status, project_id, vendor_id, project:projects(name), vendor:vendors(name)')
        .eq('business_id', businessId)
        .in('status', ['submitted', 'approved', 'recorded'])
        .order('transaction_date')
        .order('id')
        .range(from, to),
    ),
    client.from('projects').select('id, name, status, start_date, end_date').eq('business_id', businessId).order('name'),
    client.rpc('project_financial_summaries', { p_business_id: businessId }),
    client.rpc('vendor_balances', { p_business_id: businessId }),
    client
      .from('site_updates')
      .select('id, report_date, blockers, workers_count, project_id, project:projects(name)')
      .eq('business_id', businessId)
      .order('report_date', { ascending: false })
      .limit(200),
  ]);
  return { entries, projects: must(projects), summaries: must(summaries), vendors: must(vendors), siteUpdates: must(siteUpdates) };
}

export const isSpend = (e: Entry) => e.entry_type === 'expense' && e.status === 'approved';
export const isIncome = (e: Entry) => e.entry_type === 'income' && e.status === 'recorded';
export const isPending = (e: Entry) => e.entry_type === 'expense' && e.status === 'submitted';

/** Exact total as a decimal string. */
export const total = (entries: Entry[]) => fromPaise(entries.reduce((sum, e) => sum + toPaise(e.amount), 0n));

/** Totals per key, largest first. */
export function totalsBy(entries: Entry[], key: (e: Entry) => string): Array<{ name: string; total: string; count: number }> {
  const groups = new Map<string, Entry[]>();
  for (const e of entries) groups.set(key(e), [...(groups.get(key(e)) ?? []), e]);
  return [...groups].map(([name, list]) => ({ name, total: total(list), count: list.length })).sort((a, b) => (toPaise(b.total) > toPaise(a.total) ? 1 : -1));
}

export function addMonths(month: string, n: number) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/**
 * Approved spending per month, from the first entry to the last complete month (the current month
 * would look like a drop), with zero for quiet months. At most the last 24 months.
 */
export function monthlySpend(entries: Entry[], today: string): Array<{ month: string; value: number }> {
  const spend = entries.filter(isSpend);
  const current = today.slice(0, 7);
  const first = spend.reduce((min, e) => (e.transaction_date.slice(0, 7) < min ? e.transaction_date.slice(0, 7) : min), current);
  const sums = new Map<string, number>();
  for (const e of spend) sums.set(e.transaction_date.slice(0, 7), (sums.get(e.transaction_date.slice(0, 7)) ?? 0) + Number(e.amount));
  const out: Array<{ month: string; value: number }> = [];
  for (let m = first; m < current; m = addMonths(m, 1)) out.push({ month: m, value: sums.get(m) ?? 0 });
  return out.slice(-24);
}

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

export type Flag = { entry: Entry; reason: 'high' | 'duplicate'; times?: number; typical?: number; twin?: Entry };

/** Entries worth a second look: far above the usual amount for the category, or possibly entered twice. */
export function findUnusual(entries: Entry[]): Flag[] {
  const expenses = entries.filter((e) => isSpend(e) || isPending(e));
  const byCategory = groupValues(expenses, (e) => e.category);
  const high: Flag[] = byCategory
    .flatMap((group) => highOutliers(group, (e) => Number(e.amount)))
    .sort((a, b) => b.score - a.score)
    .map(({ item, typical }) => ({ entry: item, reason: 'high', typical, times: Number(item.amount) / typical }));

  const duplicates: Flag[] = [];
  for (const group of groupValues(expenses.filter((e) => e.vendor_id), (e) => `${e.vendor_id}|${e.project_id}|${toPaise(e.amount)}`)) {
    const sorted = [...group].sort((a, b) => a.transaction_date.localeCompare(b.transaction_date));
    sorted.forEach((e, i) => {
      const previous = sorted[i - 1];
      if (previous && dayNumber(e.transaction_date) - dayNumber(previous.transaction_date) <= 7) duplicates.push({ entry: e, reason: 'duplicate', twin: previous });
    });
  }
  return [...duplicates, ...high];
}

function groupValues<T>(items: T[], key: (t: T) => string): T[][] {
  const map = new Map<string, T[]>();
  for (const i of items) {
    const list = map.get(key(i));
    if (list) list.push(i);
    else map.set(key(i), [i]);
  }
  return [...map.values()];
}

export const vendorPareto = (entries: Entry[]) =>
  pareto(totalsBy(entries.filter((e) => isSpend(e) && e.vendor), (e) => e.vendor!.name).map((v) => ({ name: v.name, value: Number(v.total) })));

export type Projection = {
  id: string;
  name: string;
  budget: number;
  spent: number;
  spentShare: number;
  /** Share of the planned schedule that has passed; null without both dates. */
  timeShare: number | null;
  /** Estimated cost at completion if spending keeps the same pace; null until 10% of the time has passed. */
  projected: number | null;
  state: 'over' | 'risk' | 'ok';
};

/** Estimate at completion = spent ÷ share of schedule elapsed. Assumes even spending over the project. */
export function projectCosts(data: Dataset, today: string): Projection[] {
  const order = { over: 0, risk: 1, ok: 2 };
  return data.summaries
    .filter((s) => s.project_status === 'active' && s.budget && toPaise(s.budget) > 0n)
    .map((s): Projection => {
      const p = data.projects.find((x) => x.id === s.project_id);
      const budget = Number(s.budget);
      const spent = Number(s.approved_expenses);
      const start = p?.start_date ? dayNumber(p.start_date) : null;
      const end = p?.end_date ? dayNumber(p.end_date) : null;
      const timeShare = start !== null && end !== null && end > start ? Math.min(1, Math.max(0, (dayNumber(today) - start) / (end - start))) : null;
      const projected = timeShare !== null && timeShare >= 0.1 ? spent / timeShare : null;
      const spentShare = spent / budget;
      const state = spentShare > 1 ? 'over' : spentShare >= 0.9 || (projected !== null && projected > budget * 1.1) ? 'risk' : 'ok';
      return { id: s.project_id, name: s.project_name, budget, spent, spentShare, timeShare, projected, state };
    })
    .sort((a, b) => order[a.state] - order[b.state] || b.spentShare - a.spentShare);
}
