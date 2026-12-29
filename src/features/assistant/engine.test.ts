// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { findUnusual, monthlySpend, projectCosts, type Dataset, type Entry } from '../analytics/data';
import { ask, parsePeriod } from './engine';

const TODAY = '2026-12-28';
let n = 0;
function entry(o: Partial<Entry>): Entry {
  return {
    id: `e${++n}`, entry_type: 'expense', category: 'material', amount: '1000.00', transaction_date: '2026-12-10', description: 'Cement', status: 'approved',
    project_id: 'p1', vendor_id: 'v1', project: { name: 'Lake View Villa' }, vendor: { name: 'Sri Balaji Traders' }, ...o,
  };
}
const summary = { project_status: 'active', pending_expenses: '0' };
const data: Dataset = {
  entries: [
    entry({ amount: '1000.10' }),
    entry({ amount: '2000.20', category: 'labour', vendor: null, vendor_id: null, transaction_date: '2026-11-05' }),
    entry({ amount: '500.00', project_id: 'p2', project: { name: 'Anna Nagar Block' } }),
    entry({ amount: '700.00', status: 'submitted', vendor_id: null, vendor: null }),
    entry({ amount: '9000.00', entry_type: 'income', category: 'client_payment', status: 'recorded', vendor_id: null, vendor: null }),
  ],
  projects: [
    { id: 'p1', name: 'Lake View Villa', status: 'active', start_date: '2026-10-01', end_date: '2027-03-31' },
    { id: 'p2', name: 'Anna Nagar Block', status: 'planning', start_date: null, end_date: null },
  ],
  summaries: [
    { ...summary, project_id: 'p1', project_name: 'Lake View Villa', budget: '2000.00', approved_expenses: '3000.30', remaining_budget: '-1000.30' },
    { ...summary, project_id: 'p2', project_name: 'Anna Nagar Block', budget: '10000.00', approved_expenses: '500.00', remaining_budget: '9500.00' },
  ],
  vendors: [{ vendor_name: 'Sri Balaji Traders', balance: '1500.10' }, { vendor_name: 'KMR Steels', balance: '0' }],
  siteUpdates: [{ id: 's1', report_date: '2026-12-20', blockers: 'Sand not delivered', workers_count: 14, project_id: 'p1', project: { name: 'Lake View Villa' } }],
};
const say = (q: string, access = { budget: true, site: true }) => ask(q, data, TODAY, access);

describe('periods', () => {
  it.each([
    ['this month', '2026-12-01', '2026-12-28'],
    ['last month', '2026-11-01', '2026-11-30'],
    ['this year', '2026-04-01', '2027-03-31'],
    ['last financial year', '2025-04-01', '2026-03-31'],
    ['last 3 months', '2026-10-01', '2026-12-28'],
    ['last 7 days', '2026-12-22', '2026-12-28'],
    ['in february', '2026-02-01', '2026-02-28'],
    ['march 2025', '2025-03-01', '2025-03-31'],
    ['in may', '2026-05-01', '2026-05-31'],
  ])('%s', (q, from, to) => {
    expect(parsePeriod(q, TODAY).period).toMatchObject({ from, to });
  });
  it('does not read the verb "may" as a month', () => {
    expect(parsePeriod('what may we spend', TODAY).period).toBeNull();
  });
});

describe('answers', () => {
  it('adds up approved spending exactly, leaving out pending and income', () => {
    expect(say('How much did we spend?').text).toContain('₹3,500.30');
  });
  it('applies project, category and period filters', () => {
    expect(say('how much did we spend on lake view villa').text).toContain('₹3,000.30');
    expect(say('labour cost last month').text).toContain('₹2,000.20');
    expect(say('labour cost this month').text).toContain('no approved spending');
    expect(say('spent with Balaji').text).toContain('₹1,500.10');
  });
  it.each([
    ['which projects are over budget?', 'Over budget: Lake View Villa'],
    ['how much do we owe vendors?', '₹1,500.10 to 1 vendor'],
    ['any pending approvals', '1 expense is waiting for approval, worth ₹700.00'],
    ['total income received', '₹9,000.00'],
    ['are we making a profit', 'more than approved spending by ₹5,499.70'],
    ['who are our top vendors', 'Sri Balaji Traders is the largest vendor'],
    ['spending by category this year', 'Labour is the largest category'],
    ['what are the biggest expenses', '₹2,000.20'],
    ['any blockers on site', '14 workers'],
    ['forecast next month’s spending', 'needs at least 6 complete months'],
    ['any unusual expenses?', 'No expense stands out'],
    ['how many projects are active', '1 active'],
  ])('%s', (q, expected) => {
    expect(say(q).text).toContain(expected);
  });
  it('says so when it does not understand', () => {
    expect(say('recommend a biryani place').text).toContain('did not understand');
  });
  it('declares words it could not use as a filter', () => {
    expect(say('total spending on kitchen').basis).toContain('Not taken into account: “kitchen”');
    expect(say('labour cost last month').basis).not.toContain('Not taken');
  });
  it('respects missing permissions', () => {
    const none = { budget: false, site: false };
    expect(say('budget status', none)).toEqual({ text: 'Your role does not include viewing project budgets.' });
    expect(say('any blockers on site', none).table).toBeUndefined();
  });
});

describe('analytics data', () => {
  it('fills quiet months with zero and leaves out the current month', () => {
    const rows = monthlySpend([entry({ transaction_date: '2026-09-03', amount: '10' }), entry({ transaction_date: '2026-11-03', amount: '30' }), entry({})], TODAY);
    expect(rows).toEqual([{ month: '2026-09', value: 10 }, { month: '2026-10', value: 0 }, { month: '2026-11', value: 30 }]);
  });
  it('spots a repeated bill only within a week', () => {
    const near = [entry({ transaction_date: '2026-12-01' }), entry({ transaction_date: '2026-12-05' })];
    const far = [entry({ transaction_date: '2026-11-01' }), entry({ transaction_date: '2026-12-05' })];
    expect(findUnusual(near).map((f) => f.reason)).toEqual(['duplicate']);
    expect(findUnusual(far)).toEqual([]);
  });
  it('projects final cost from the share of time passed', () => {
    const p = projectCosts(data, TODAY)[0]!;
    expect(p).toMatchObject({ name: 'Lake View Villa', state: 'over' });
    expect(p.timeShare).toBeCloseTo(88 / 181, 5);
    expect(p.projected).toBeCloseTo(3000.3 / (88 / 181), 2);
    expect(projectCosts(data, TODAY)[1]).toMatchObject({ projected: null, state: 'ok' });
  });
});
