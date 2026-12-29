/**
 * Statistics used by the Analytics page and the assistant. These are estimates, so plain numbers
 * are fine here; exact totals shown to users are still added up in paise.
 */
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function median(xs: number[]) {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

// ---- Forecasting -----------------------------------------------------------

type Forecaster = { name: string; explain: string; run: (ys: number[], horizon: number) => number[] };

/** Least-squares straight line through the points (0, y0), (1, y1), … */
export function linearFit(ys: number[]) {
  const xBar = (ys.length - 1) / 2;
  const yBar = mean(ys);
  let sxy = 0;
  let sxx = 0;
  ys.forEach((y, x) => {
    sxy += (x - xBar) * (y - yBar);
    sxx += (x - xBar) ** 2;
  });
  const slope = sxx === 0 ? 0 : sxy / sxx;
  return { slope, intercept: yBar - slope * xBar };
}

const steps = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

export const FORECASTERS: Forecaster[] = [
  {
    name: '3-month average',
    explain: 'the average of the last three months',
    run: (ys, h) => steps(h).map(() => mean(ys.slice(-3))),
  },
  {
    name: 'Linear trend',
    explain: 'a straight line fitted through every month',
    run: (ys, h) => {
      const { slope, intercept } = linearFit(ys);
      return steps(h).map((k) => intercept + slope * (ys.length - 1 + k));
    },
  },
  {
    name: 'Exponential smoothing',
    explain: "Holt's method, which tracks level and trend and trusts recent months more",
    run: (ys, h) => {
      const alpha = 0.5;
      const beta = 0.3;
      let level = ys[0] ?? 0;
      let trend = (ys[1] ?? level) - level;
      for (const y of ys.slice(1)) {
        const previous = level;
        level = alpha * y + (1 - alpha) * (level + trend);
        trend = beta * (level - previous) + (1 - beta) * trend;
      }
      return steps(h).map((k) => level + trend * k);
    },
  },
];

export const MIN_FORECAST_MONTHS = 6;

export type Forecast = {
  model: string;
  explain: string;
  points: Array<{ value: number; low: number; high: number }>;
  /** Mean absolute one-month-ahead error of every model on past months, best first. */
  scores: Array<{ model: string; mae: number }>;
  testedMonths: number;
};

/**
 * Picks the model with the lowest error on past months. Each past month (from the 4th on) is
 * predicted using only the months before it. The range is ±1.28 × RMSE × √h, about 80% if errors
 * are roughly normal.
 */
export function forecast(ys: number[], horizon = 3): Forecast | null {
  if (ys.length < MIN_FORECAST_MONTHS || ys.every((y) => y === 0)) return null;
  const results = FORECASTERS.map((f) => {
    const errors: number[] = [];
    for (let t = 3; t < ys.length; t++) errors.push(ys[t]! - Math.max(0, f.run(ys.slice(0, t), 1)[0]!));
    return { f, mae: mean(errors.map(Math.abs)), rmse: Math.sqrt(mean(errors.map((e) => e * e))) };
  }).sort((a, b) => a.mae - b.mae);
  const best = results[0]!;
  return {
    model: best.f.name,
    explain: best.f.explain,
    points: best.f.run(ys, horizon).map((raw, i) => {
      const value = Math.max(0, raw);
      const spread = 1.28 * best.rmse * Math.sqrt(i + 1);
      return { value, low: Math.max(0, value - spread), high: value + spread };
    }),
    scores: results.map((r) => ({ model: r.f.name, mae: r.mae })),
    testedMonths: ys.length - 3,
  };
}

// ---- Outliers --------------------------------------------------------------

export const MIN_GROUP = 8;
const THRESHOLD = 3.5;

/**
 * Modified z-score (Iglewicz and Hoaglin) on log amounts. The median and MAD are barely moved by
 * the outliers themselves, and logs suit amounts that range from petty cash to lakhs.
 */
export function highOutliers<T>(items: T[], amount: (item: T) => number): Array<{ item: T; score: number; typical: number }> {
  if (items.length < MIN_GROUP) return [];
  const logs = items.map((i) => Math.log(amount(i)));
  const mid = median(logs);
  const deviations = logs.map((l) => Math.abs(l - mid));
  const mad = median(deviations);
  // When over half the amounts are identical the MAD is 0; fall back to the mean deviation.
  const scale = mad > 1e-9 ? mad / 0.6745 : mean(deviations) * 1.253314;
  if (scale <= 1e-9) return [];
  return items
    .map((item, i) => ({ item, score: (logs[i]! - mid) / scale, typical: Math.exp(mid) }))
    .filter((r) => r.score > THRESHOLD)
    .sort((a, b) => b.score - a.score);
}

// ---- Pareto ----------------------------------------------------------------

export type ParetoRow = { name: string; value: number; share: number; cumulative: number; tier: 'A' | 'B' | 'C' };

/** ABC classes: A covers the first 80% of spending, B up to 95%, C the rest. */
export function pareto(rows: Array<{ name: string; value: number }>): ParetoRow[] {
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  if (total <= 0) return [];
  let running = 0;
  return [...rows]
    .sort((a, b) => b.value - a.value)
    .map((r) => {
      const before = running / total;
      running += r.value;
      return { ...r, share: r.value / total, cumulative: running / total, tier: before < 0.8 ? 'A' : before < 0.95 ? 'B' : 'C' };
    });
}
