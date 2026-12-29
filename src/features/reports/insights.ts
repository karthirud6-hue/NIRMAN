import { formatINR, todayIST } from '../../lib/format';
import { categoryLabel, fromPaise, percent, toPaise } from '../finance/constants';

type MonthlyTotal = { month: string; expenses: string };
type CategoryTotal = { category: string; total: string };
type ProjectSummary = {
  project_id: string;
  project_name: string;
  project_status: string;
  budget: string | null;
  approved_expenses: string;
  remaining_budget: string | null;
};

export type SpendingInsight = {
  id: string;
  tone: 'info' | 'warning';
  message: string;
};

function monthLabel(month: string) {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function monthEnd(month: string) {
  const [year, value] = month.split('-').map(Number) as [number, number];
  return `${month}-${String(new Date(Date.UTC(year, value, 0)).getUTCDate()).padStart(2, '0')}`;
}

function completeMonths(from: string, to: string, asOf: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(to) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(asOf) ||
    from > to
  ) return [];

  const [firstYear, firstMonth] = from.slice(0, 7).split('-').map(Number) as [number, number];
  const last = to.slice(0, 7);
  const currentMonth = asOf.slice(0, 7);
  const months: string[] = [];
  const firstIndex = firstYear * 12 + firstMonth - 1;
  const lastIndex = Number(last.slice(0, 4)) * 12 + Number(last.slice(5, 7)) - 1;

  for (let index = firstIndex; index <= lastIndex; index += 1) {
    const year = Math.floor(index / 12);
    const month = (index % 12) + 1;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    if (`${key}-01` >= from && monthEnd(key) <= to && key < currentMonth) months.push(key);
  }
  return months;
}

export function buildSpendingInsights(
  monthly: MonthlyTotal[],
  categories: CategoryTotal[],
  projects: ProjectSummary[],
  from: string,
  to: string,
  asOf: string = todayIST(),
): SpendingInsight[] {
  const insights: SpendingInsight[] = [];

  const monthlyByKey = new Map(monthly.map((row) => [row.month.slice(0, 7), toPaise(row.expenses)]));
  const months = completeMonths(from, to, asOf);
  if (months.length >= 4) {
    const recent = monthlyByKey.get(months[months.length - 1]!) ?? 0n;
    const previous = months.slice(-4, -1).reduce((total, key) => total + (monthlyByKey.get(key) ?? 0n), 0n);
    if (previous > 0n && recent * 2n > previous) {
      const increase = Math.round(Number(((recent * 3n - previous) * 100n) / previous));
      const average = formatINR(fromPaise(previous / 3n));
      insights.push({
        id: 'monthly-spike',
        tone: 'warning',
        message: `${monthLabel(months[months.length - 1]!)} approved expenses were about ${increase}% above the average of the previous three complete months (${average}).`,
      });
    }
  }

  const categoryTotal = categories.reduce((total, row) => total + toPaise(row.total), 0n);
  const leadingCategory = categories.reduce<CategoryTotal | undefined>(
    (leading, row) => (!leading || toPaise(row.total) > toPaise(leading.total) ? row : leading),
    undefined,
  );
  if (leadingCategory && categoryTotal > 0n) {
    const share = percent(leadingCategory.total, fromPaise(categoryTotal));
    if (share !== null && share >= 40) {
      insights.push({
        id: 'category-concentration',
        tone: 'info',
        message: `${categoryLabel(leadingCategory.category)} is ${share}% of approved expenses in this period, the largest share of any category.`,
      });
    }
  }

  for (const project of projects) {
    if (project.project_status !== 'active' || !project.budget) continue;
    const utilization = percent(project.approved_expenses, project.budget);
    if (utilization !== null && utilization >= 80) {
      insights.push({
        id: `budget-${project.project_id}`,
        tone: 'warning',
        message:
          utilization >= 100
            ? `${project.project_name} is ${formatINR(fromPaise(toPaise(project.approved_expenses) - toPaise(project.budget)))} over its budget.`
            : `${project.project_name} has used ${utilization}% of its budget (${formatINR(project.remaining_budget ?? '0')} remaining).`,
      });
    }
  }

  return insights;
}
