import { describe, expect, it } from 'vitest';
import { buildSpendingInsights } from './insights';

describe('buildSpendingInsights', () => {
  it('flags a completed month that is more than 50% above the prior three-month average', () => {
    const insights = buildSpendingInsights(
      [
        { month: '2026-04-01', expenses: '100000' },
        { month: '2026-05-01', expenses: '100000' },
        { month: '2026-06-01', expenses: '100000' },
        { month: '2026-07-01', expenses: '200000' },
        { month: '2026-08-01', expenses: '900000' },
      ],
      [],
      [],
      '2026-04-01',
      '2027-03-31',
      '2026-08-15',
    );

    expect(insights).toHaveLength(1);
    expect(insights[0]?.id).toBe('monthly-spike');
    expect(insights[0]?.message).toContain('July 2026');
    expect(insights[0]?.message).toContain('100%');
  });

  it('reports category concentration and near-budget active projects', () => {
    const insights = buildSpendingInsights(
      [],
      [
        { category: 'Labour', total: '400' },
        { category: 'Material', total: '600' },
      ],
      [
        {
          project_id: 'active',
          project_name: 'Active site',
          project_status: 'active',
          budget: '1000',
          approved_expenses: '800',
          remaining_budget: '200',
        },
        {
          project_id: 'completed',
          project_name: 'Completed site',
          project_status: 'completed',
          budget: '1000',
          approved_expenses: '900',
          remaining_budget: '100',
        },
      ],
      '2026-04-01',
      '2026-08-31',
      '2026-08-15',
    );

    expect(insights.map((insight) => insight.id)).toEqual(['category-concentration', 'budget-active']);
    expect(insights[0]?.message).toContain('60%');
    expect(insights[1]?.message).toContain('80%');
  });

  it('does not infer a spending spike from fewer than four complete months', () => {
    const insights = buildSpendingInsights(
      [
        { month: '2026-06-01', expenses: '1000' },
        { month: '2026-07-01', expenses: '1000' },
        { month: '2026-08-01', expenses: '9000' },
      ],
      [],
      [],
      '2026-05-15',
      '2026-08-31',
      '2026-08-15',
    );

    expect(insights).toEqual([]);
  });

  it('does not flag a month that is exactly 50% above the comparison average', () => {
    const insights = buildSpendingInsights(
      [
        { month: '2026-04-01', expenses: '100' },
        { month: '2026-05-01', expenses: '100' },
        { month: '2026-06-01', expenses: '100' },
        { month: '2026-07-01', expenses: '150' },
      ],
      [],
      [],
      '2026-04-01',
      '2026-07-31',
      '2026-08-15',
    );

    expect(insights).toEqual([]);
  });
});
