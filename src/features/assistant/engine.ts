/**
 * The assistant. It runs in the browser and makes no network calls:
 *   1. entities: project, vendor, category and period are found by matching names and date phrases;
 *   2. intent:   the remaining words go to a Naive Bayes classifier trained on the phrases below;
 *   3. answer:   a fixed calculation over the user's own records. Nothing is generated or guessed.
 */
import { NaiveBayes, tokenize } from '../../lib/ml/naiveBayes';
import { forecast, MIN_FORECAST_MONTHS } from '../../lib/ml/stats';
import { compactINR, shortMonth } from '../../lib/money-display';
import { financialYear, formatDate, formatINR } from '../../lib/format';
import { categoryLabel, fromPaise, toPaise } from '../finance/constants';
import { addMonths, findUnusual, isIncome, isPending, isSpend, monthlySpend, projectCosts, total, totalsBy, type Dataset, type Entry, type Project } from '../analytics/data';

const TRAINING = {
  spend: ['how much did we spend', 'total spending', 'total expenses', 'how much money spent', 'what is the cost so far', 'expense amount', 'how much have we paid for', 'spent on', 'spend cost'],
  income: ['how much income', 'money received', 'total income received', 'client payment received', 'how much did we earn', 'revenue collected', 'advance received from client'],
  net: ['profit or loss', 'are we making profit', 'net balance', 'income minus expenses', 'cash flow position', 'net cash', 'surplus deficit', 'margin'],
  pending: ['pending approvals', 'what is waiting for approval', 'expenses awaiting approval', 'unapproved bills', 'need to approve', 'approve'],
  owed: ['how much do we owe vendors', 'vendor balance', 'outstanding dues', 'unpaid vendor bills', 'who do we need to pay', 'amount payable', 'owe money', 'due to supplier'],
  vendors: ['top vendors', 'biggest suppliers', 'which vendor do we spend most on', 'largest vendor', 'vendor ranking', 'main supplier'],
  categories: ['spending by category', 'category breakdown', 'where is the money going', 'which category costs the most', 'cost split', 'breakdown of expenses', 'break down'],
  largest: ['largest expenses', 'biggest bills', 'highest expense', 'top expenses', 'most expensive purchase', 'biggest payments'],
  budget: ['budget status', 'which projects are over budget', 'budget remaining', 'how much budget is left', 'budget used', 'exceed budget', 'cost overrun'],
  forecast: ['forecast spending', 'predict next month expenses', 'expected cost next month', 'future spending', 'how much will we spend', 'estimate upcoming', 'prediction'],
  unusual: ['unusual expenses', 'anything suspicious', 'anomaly outlier', 'duplicate bills', 'strange amounts', 'fraud wrong entry', 'check abnormal'],
  site: ['site problems', 'blockers on site', 'latest site report', 'how many workers', 'what is delaying work', 'site issue delay', 'labour count workers on site'],
  projects: ['list projects', 'how many projects', 'active projects', 'project status', 'which projects are running', 'show all projects'],
} as const;
type Intent = keyof typeof TRAINING;

const classifier = new NaiveBayes(Object.entries(TRAINING).flatMap(([label, texts]) => texts.map((text) => ({ text, label }))), 0.2);
const MIN_CONFIDENCE = 0.35;

export const SUGGESTIONS = [
  'How much did we spend this month?',
  'Which projects are over budget?',
  'How much do we owe vendors?',
  'Forecast next month’s spending',
  'Any unusual expenses?',
  'Spending by category this year',
];

export type Answer = {
  text: string;
  table?: { head: string[]; rows: string[][] };
  link?: { to: string; label: string };
  /** What the answer counts, so the reader can check it. */
  basis?: string;
};
export type AssistantAccess = { budget: boolean; site: boolean };

// ---- Entities --------------------------------------------------------------

export type Period = { from: string; to: string; label: string };
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const shiftDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const monthEnd = (month: string) => shiftDays(`${addMonths(month, 1)}-01`, -1);

/** Finds a date phrase and returns the period plus the question without that phrase. */
export function parsePeriod(question: string, today: string): { period: Period | null; rest: string } {
  const month = today.slice(0, 7);
  const fy = financialYear(new Date(`${today}T06:00:00Z`));
  const fyStart = Number(fy.from.slice(0, 4));
  const rules: Array<[RegExp, (m: RegExpExecArray) => Period]> = [
    [/\btoday\b/, () => ({ from: today, to: today, label: 'today' })],
    [/\byesterday\b/, () => ({ from: shiftDays(today, -1), to: shiftDays(today, -1), label: 'yesterday' })],
    [/\b(?:last|past) (\d{1,3}) days?\b/, (m) => ({ from: shiftDays(today, 1 - Math.max(1, Number(m[1]))), to: today, label: `the last ${m[1]} days` })],
    [
      /\b(?:last|past) (\d{1,2}) months?\b/,
      (m) => ({ from: `${addMonths(month, 1 - Math.max(1, Number(m[1])))}-01`, to: today, label: `the last ${m[1]} months, including this one` }),
    ],
    [/\b(?:this|past|last) week\b/, () => ({ from: shiftDays(today, -6), to: today, label: 'the last 7 days' })],
    [/\bthis month\b/, () => ({ from: `${month}-01`, to: today, label: 'this month' })],
    [/\b(?:last|previous) month\b/, () => ({ from: `${addMonths(month, -1)}-01`, to: monthEnd(addMonths(month, -1)), label: shortMonth(addMonths(month, -1)) })],
    [/\b(?:last|previous) (?:financial )?(?:year|fy)\b/, () => ({ from: `${fyStart - 1}-04-01`, to: `${fyStart}-03-31`, label: `FY ${fyStart - 1}-${String(fyStart % 100).padStart(2, '0')}` })],
    [/\bthis (?:financial )?(?:year|fy)\b/, () => ({ from: fy.from, to: fy.to, label: fy.label })],
    [
      // "may" only counts as a month after a preposition or before a year, so "may we…" is left alone.
      new RegExp(`\\b(?:(in|for|during|of) )?(${MONTHS.map((m) => `${m}|${m.slice(0, 3)}`).join('|')}|sept)(?: (\\d{4}))?\\b`),
      (m) => {
        const index = MONTHS.findIndex((name) => name.startsWith(m[2]!.slice(0, 3)));
        const mm = String(index + 1).padStart(2, '0');
        const year = Number(today.slice(0, 4));
        const key = m[3] ? `${m[3]}-${mm}` : `${year}-${mm}` <= month ? `${year}-${mm}` : `${year - 1}-${mm}`;
        return { from: `${key}-01`, to: monthEnd(key), label: shortMonth(key) };
      },
    ],
  ];
  const q = question.toLowerCase();
  for (const [re, build] of rules) {
    const m = re.exec(q);
    if (!m || (m[2] === 'may' && !m[1] && !m[3])) continue;
    return { period: build(m), rest: q.replace(m[0], ' ') };
  }
  return { period: null, rest: q };
}

const words = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** Words too common in names to identify one on their own. */
const GENERIC = new Set(
  'project projects site sites house home villa apartment building block phase tower office general construction constructions traders trader enterprises enterprise suppliers supplier supply supplies company agency agencies works work and the of for sri new material materials labour vendor vendors budget cost total steel cement sand paint hardware electricals transport'.split(' '),
);

/** Matches a full name first, then a distinctive word that belongs to only one name. */
export function findName<T extends { name: string }>(question: string, items: T[]): { item: T; rest: string } | null {
  const q = ` ${words(question).join(' ')} `;
  const full = items
    .map((item) => ({ item, key: words(item.name).join(' ') }))
    .filter(({ key }) => key && q.includes(` ${key} `))
    .sort((a, b) => b.key.length - a.key.length)[0];
  if (full) return { item: full.item, rest: q.replace(` ${full.key} `, ' ') };
  for (const word of words(question)) {
    if (word.length < 3 || GENERIC.has(word)) continue;
    const hits = items.filter((i) => words(i.name).includes(word));
    if (hits.length === 1) {
      const own = new Set(words(hits[0]!.name));
      return { item: hits[0]!, rest: words(question).filter((w) => !own.has(w) || GENERIC.has(w)).join(' ') };
    }
  }
  return null;
}

const CATEGORY_WORDS: Record<string, RegExp> = {
  material: /\bmaterials?\b/,
  labour: /\b(labou?r|wages?)\b(?! count)/,
  equipment: /\b(equipment|machinery|machines?)\b/,
  subcontract: /\bsub ?-?contract(ors?|s)?\b/,
  transport: /\b(transport(ation)?|freight)\b/,
  fuel: /\b(fuel|diesel|petrol)\b/,
  site_overhead: /\boverheads?\b/,
  professional_fees: /\bprofessional( fees?)?\b/,
  permits_fees: /\bpermits?\b/,
};

// ---- Answers ---------------------------------------------------------------

const HELP =
  'I can answer questions about spending, income, budgets, vendors, approvals, forecasts, unusual expenses and site reports. You can name a project, vendor, category or period, for example “labour cost last month”.';

/** Answers a question, and says which words it could not use instead of silently ignoring them. */
export function ask(question: string, data: Dataset, today: string, access: AssistantAccess): Answer {
  const { answer, unused } = respond(question, data, today, access);
  if (unused.length === 0 || !answer.basis) return answer;
  return { ...answer, basis: `${answer.basis} Not taken into account: ${unused.map((w) => `“${w}”`).join(', ')}.` };
}

function respond(question: string, data: Dataset, today: string, access: AssistantAccess): { answer: Answer; unused: string[] } {
  const { period, rest: noPeriod } = parsePeriod(question, today);
  const projectHit = findName(noPeriod, data.projects);
  const vendorNames = [...new Set(data.vendors.map((v) => v.vendor_name))].map((name) => ({ name }));
  const vendorHit = findName(projectHit?.rest ?? noPeriod, vendorNames);
  const rest = vendorHit?.rest ?? projectHit?.rest ?? noPeriod;
  const category = Object.keys(CATEGORY_WORDS).find((c) => CATEGORY_WORDS[c]!.test(rest)) ?? null;
  const project = projectHit?.item ?? null;
  const vendor = vendorHit?.item.name ?? null;

  const prediction = classifier.predict(rest);
  let intent = prediction && prediction.confidence >= MIN_CONFIDENCE ? (prediction.label as Intent) : null;
  // "Labour last month" or just a vendor name: a filter without a verb means spending.
  if (!intent && (category || vendor || project)) intent = 'spend';
  const filterWords = new Set(category ? tokenize(CATEGORY_WORDS[category]!.exec(rest)?.[0] ?? '') : []);
  const unused = (prediction?.unknown ?? tokenize(rest)).filter((w) => !filterWords.has(w));
  // Mostly unfamiliar words means the question is probably about something else.
  const offTopic = unused.length > tokenize(rest).length / 2;
  if (!intent || offTopic) return { answer: { text: `I did not understand that. ${HELP}` }, unused: [] };
  return { answer: answerFor(intent, { data, today, access, period, project, vendor, category }), unused };
}

type Query = {
  data: Dataset;
  today: string;
  access: AssistantAccess;
  period: Period | null;
  project: Project | null;
  vendor: string | null;
  category: string | null;
};

function answerFor(intent: Intent, { data, today, access, period, project, vendor, category }: Query): Answer {

  const scope = [category && categoryLabel(category), vendor && `vendor ${vendor}`, project && project.name].filter(Boolean).join(', ');
  const when = period ? period.label : 'all time';
  const inScope = (e: Entry) =>
    (!period || (e.transaction_date >= period.from && e.transaction_date <= period.to)) &&
    (!project || e.project_id === project.id) &&
    (!vendor || e.vendor?.name === vendor) &&
    (!category || e.category === category || e.entry_type === 'income');
  const spend = data.entries.filter((e) => isSpend(e) && inScope(e));
  const counted = (what: string) => `Counts ${what}. Period: ${when}.${scope ? ` Filter: ${scope}.` : ''}`;
  const forScope = scope ? ` for ${scope}` : '';
  const entryRows = (list: Entry[]) => list.map((e) => [formatDate(e.transaction_date), e.description, e.project?.name ?? '-', formatINR(e.amount)]);
  const ENTRY_HEAD = ['Date', 'Description', 'Project', 'Amount'];

  switch (intent) {
    case 'spend':
      return {
        text: spend.length ? `Approved spending${forScope} is ${formatINR(total(spend))} across ${spend.length} ${spend.length === 1 ? 'entry' : 'entries'}.` : `There is no approved spending${forScope} in this period.`,
        basis: counted('approved expenses, by date of the transaction'),
        link: { to: '/finance', label: 'Open Finance' },
      };
    case 'income': {
      const income = data.entries.filter((e) => isIncome(e) && inScope(e));
      return {
        text: `Recorded income${project ? ` for ${project.name}` : ''} is ${formatINR(total(income))} across ${income.length} ${income.length === 1 ? 'entry' : 'entries'}.`,
        basis: `Counts recorded income. Period: ${when}.`,
      };
    }
    case 'net': {
      const base = data.entries.filter((e) => (!period || (e.transaction_date >= period.from && e.transaction_date <= period.to)) && (!project || e.project_id === project.id));
      const income = total(base.filter(isIncome));
      const cost = total(base.filter(isSpend));
      const net = toPaise(income) - toPaise(cost);
      return {
        text: `Income is ${net < 0n ? 'less' : 'more'} than approved spending by ${formatINR(fromPaise(net < 0n ? -net : net))}${project ? ` for ${project.name}` : ''}.`,
        table: { head: ['', 'Amount'], rows: [['Income', formatINR(income)], ['Approved spending', formatINR(cost)], ['Difference', formatINR(fromPaise(net))]] },
        basis: `Recorded income minus approved expenses. Period: ${when}. This is not accounting profit.`,
      };
    }
    case 'pending': {
      const list = data.entries.filter((e) => isPending(e) && inScope(e));
      const top = [...list].sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, 5);
      return {
        text: list.length ? `${list.length} ${list.length === 1 ? 'expense is' : 'expenses are'} waiting for approval, worth ${formatINR(total(list))}.` : 'Nothing is waiting for approval.',
        ...(top.length > 0 && { table: { head: ENTRY_HEAD, rows: entryRows(top) } }),
        basis: `${counted('submitted expenses')}${list.length > 5 ? ' Showing the five largest.' : ''}`,
        link: { to: '/finance', label: 'Review approvals' },
      };
    }
    case 'owed': {
      const list = data.vendors.filter((v) => toPaise(v.balance) > 0n && (!vendor || v.vendor_name === vendor)).sort((a, b) => (toPaise(b.balance) > toPaise(a.balance) ? 1 : -1));
      const sum = fromPaise(list.reduce((s, v) => s + toPaise(v.balance), 0n));
      return {
        text: list.length ? (vendor ? `You owe ${vendor} ${formatINR(sum)}.` : `You owe ${formatINR(sum)} to ${list.length} ${list.length === 1 ? 'vendor' : 'vendors'}.`) : `Nothing is owed${vendor ? ` to ${vendor}` : ' to vendors'}.`,
        ...(!vendor && list.length > 0 && { table: { head: ['Vendor', 'Balance'], rows: list.slice(0, 8).map((v) => [v.vendor_name, formatINR(v.balance)]) } }),
        basis: `Opening balance plus approved expenses minus payments, as of today, across all projects.${!vendor && list.length > 8 ? ' Showing the eight largest.' : ''}`,
        link: { to: '/vendors', label: 'Open Vendors' },
      };
    }
    case 'vendors': {
      const rows = totalsBy(spend.filter((e) => e.vendor), (e) => e.vendor!.name).slice(0, 5);
      return rows.length
        ? {
            text: `${rows[0]!.name} is the largest vendor, with ${formatINR(rows[0]!.total)} of approved bills.`,
            table: { head: ['Vendor', 'Bills', 'Amount'], rows: rows.map((r) => [r.name, String(r.count), formatINR(r.total)]) },
            basis: counted('approved expenses linked to a vendor'),
          }
        : { text: 'There are no approved vendor bills in this period.', basis: counted('approved expenses linked to a vendor') };
    }
    case 'categories': {
      const rows = totalsBy(spend, (e) => categoryLabel(e.category));
      const sum = toPaise(total(spend));
      return rows.length
        ? {
            text: `${rows[0]!.name} is the largest category, at ${formatINR(rows[0]!.total)}.`,
            table: { head: ['Category', 'Share', 'Amount'], rows: rows.map((r) => [r.name, `${Number((toPaise(r.total) * 1000n) / sum) / 10}%`, formatINR(r.total)]) },
            basis: counted('approved expenses'),
            link: { to: '/reports', label: 'Open Reports' },
          }
        : { text: 'There is no approved spending in this period.', basis: counted('approved expenses') };
    }
    case 'largest': {
      const top = [...spend].sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, 5);
      return top.length
        ? { text: `The largest expense is ${formatINR(top[0]!.amount)}: ${top[0]!.description}.`, table: { head: ENTRY_HEAD, rows: entryRows(top) }, basis: counted('approved expenses') }
        : { text: 'There is no approved spending in this period.', basis: counted('approved expenses') };
    }
    case 'budget': {
      if (!access.budget) return { text: 'Your role does not include viewing project budgets.' };
      const list = data.summaries.filter((s) => s.budget && s.remaining_budget && s.project_status !== 'archived' && (!project || s.project_id === project.id));
      if (!list.length) return { text: project ? `${project.name} has no budget set.` : 'No project has a budget set yet.', link: { to: '/projects', label: 'Open Projects' } };
      const over = list.filter((s) => toPaise(s.remaining_budget!) < 0n);
      const atRisk = projectCosts(data, today).filter((p) => p.state === 'risk' && (!project || p.id === project.id));
      return {
        text:
          (over.length ? `Over budget: ${over.map((s) => s.project_name).join(', ')}.` : project ? `${project.name} is within its budget.` : 'No project is over budget.') +
          (atRisk.length ? ` At risk of going over: ${atRisk.map((p) => p.name).join(', ')}.` : ''),
        table: { head: ['Project', 'Budget', 'Spent', 'Remaining'], rows: list.map((s) => [s.project_name, formatINR(s.budget!), formatINR(s.approved_expenses), formatINR(s.remaining_budget!)]) },
        basis: 'Budget minus approved expenses, all time. “At risk” means 90% used, or on pace to finish more than 10% over.',
        link: { to: '/analytics', label: 'See cost projections' },
      };
    }
    case 'forecast': {
      const scoped = data.entries.filter((e) => (!project || e.project_id === project.id) && (!category || e.category === category) && (!vendor || e.vendor?.name === vendor));
      const series = monthlySpend(scoped, today);
      const f = forecast(series.map((s) => s.value));
      if (!f) return { text: `A forecast needs at least ${MIN_FORECAST_MONTHS} complete months of approved spending${forScope}. There ${series.length === 1 ? 'is 1' : `are ${series.length}`} so far.` };
      const month = today.slice(0, 7);
      return {
        text: `Spending${forScope} is estimated at about ${compactINR(f.points[0]!.value)} this month and ${compactINR(f.points[1]!.value)} next month.`,
        table: { head: ['Month', 'Estimate', 'Likely range'], rows: f.points.map((p, i) => [shortMonth(addMonths(month, i)), compactINR(p.value), `${compactINR(p.low)} to ${compactINR(p.high)}`]) },
        basis: `Model: ${f.model}, the most accurate of three on ${f.testedMonths} past months (average error ${compactINR(f.scores[0]!.mae)}). An estimate, not a promise.`,
        link: { to: '/analytics', label: 'Open Analytics' },
      };
    }
    case 'unusual': {
      const flags = findUnusual(data.entries).filter((f) => inScope(f.entry)).slice(0, 6);
      return {
        text: flags.length ? `${flags.length === 6 ? 'These are the first six entries' : flags.length === 1 ? 'One entry is' : `${flags.length} entries are`} worth a second look. They may still be correct.` : 'No expense stands out as unusual.',
        ...(flags.length > 0 && {
          table: {
            head: ['Date', 'Description', 'Why', 'Amount'],
            rows: flags.map((f) => [formatDate(f.entry.transaction_date), f.entry.description, f.reason === 'high' ? `${f.times!.toFixed(1)}× the usual ${categoryLabel(f.entry.category)} amount` : 'Same vendor and amount within a week', formatINR(f.entry.amount)]),
          },
        }),
        basis: `Checks approved and waiting expenses for amounts far above the category's median and for possible duplicates. Period: ${when}.`,
        link: { to: '/analytics', label: 'Open Analytics' },
      };
    }
    case 'site': {
      if (!access.site) return { text: 'Your role does not include viewing site reports.' };
      const list = data.siteUpdates.filter((s) => (!project || s.project_id === project.id) && (!period || (s.report_date >= period.from && s.report_date <= period.to)));
      const latest = list[0];
      if (!latest) return { text: 'There are no site reports for that.', link: { to: '/site-reports', label: 'Open Site reports' } };
      const blocked = list.filter((s) => s.blockers).slice(0, 5);
      return {
        text: `The latest report is from ${latest.project?.name ?? 'a site'} on ${formatDate(latest.report_date)}${latest.workers_count === null ? '' : `, with ${latest.workers_count} workers`}. ${blocked.length ? 'These are the most recent blockers.' : 'No blockers were reported.'}`,
        ...(blocked.length > 0 && { table: { head: ['Date', 'Project', 'Blocker'], rows: blocked.map((s) => [formatDate(s.report_date), s.project?.name ?? '-', s.blockers!.slice(0, 140)]) } }),
        basis: `Looks at the 200 most recent site reports. Period: ${when}.`,
        link: { to: '/site-reports', label: 'Open Site reports' },
      };
    }
    case 'projects': {
      const list = data.projects.filter((p) => p.status !== 'archived' && (!project || p.id === project.id));
      const active = list.filter((p) => p.status === 'active').length;
      return {
        text: project && list[0] ? `${project.name} is ${list[0].status.replace('_', ' ')}.` : `There ${list.length === 1 ? 'is 1 project' : `are ${list.length} projects`}, ${active} active.`,
        table: { head: ['Project', 'Status', 'Planned end'], rows: list.map((p) => [p.name, p.status.replace('_', ' '), p.end_date ? formatDate(p.end_date) : '-']) },
        basis: 'Archived projects are left out.',
        link: { to: '/projects', label: 'Open Projects' },
      };
    }
  }
}
