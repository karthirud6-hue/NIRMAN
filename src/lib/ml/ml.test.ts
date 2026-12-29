// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluateCategoryModel, suggestCategory, trainCategoryModel } from './categoryModel';
import { NaiveBayes, tokenize } from './naiveBayes';
import { forecast, highOutliers, linearFit, median, pareto } from './stats';

describe('naive bayes', () => {
  it('matches a hand-worked posterior', () => {
    // Vocabulary {cement, diesel}; one two-word and one one-word document.
    const nb = new NaiveBayes([
      { text: 'cement cement', label: 'material' },
      { text: 'diesel', label: 'fuel' },
    ]);
    // material: 1/2 × (2+1)/(2+2) = 0.375 ; fuel: 1/2 × (0+1)/(1+2) = 0.1667
    const p = nb.predict('cement')!;
    expect(p.label).toBe('material');
    expect(p.confidence).toBeCloseTo(0.375 / (0.375 + 1 / 6), 6);
  });

  it('gives no answer when every word is new', () => {
    expect(new NaiveBayes([{ text: 'cement', label: 'material' }]).predict('zebra')).toBeNull();
  });

  it('ignores numbers, filler words and plurals', () => {
    expect(tokenize('50 bags of the Cement')).toEqual(['bag', 'cement']);
  });
});

describe('category suggestions', () => {
  it.each([
    ['50 bags OPC cement', 'material'],
    ['Mason wages for the week', 'labour'],
    ['JCB hire 6 hours', 'equipment'],
    ['Diesel for generator', 'fuel'],
    ['Architect fees second instalment', 'professional_fees'],
  ])('%s -> %s', (text, label) => {
    expect(suggestCategory(trainCategoryModel([]), text)?.label).toBe(label);
  });

  it('learns wording from the business history', () => {
    const history = Array.from({ length: 5 }, () => ({ description: 'Kumar site team', category: 'subcontract' }));
    expect(suggestCategory(trainCategoryModel([]), 'Kumar')).toBeNull();
    expect(suggestCategory(trainCategoryModel(history), 'Kumar')?.label).toBe('subcontract');
  });

  it('is only scored with enough entries, and counts add up', () => {
    const history = Array.from({ length: 30 }, (_, i) => (i % 3 ? { description: 'cement bags', category: 'material' } : { description: 'mason wages', category: 'labour' }));
    expect(evaluateCategoryModel(history.slice(0, 19))).toBeNull();
    expect(evaluateCategoryModel(history)).toEqual({ tested: 30, answered: 30, correct: 30, baselineCorrect: 20 });
  });
});

describe('statistics', () => {
  it('computes the median and a least-squares line', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    const { slope, intercept } = linearFit([10, 12, 14, 16]);
    expect(slope).toBeCloseTo(2);
    expect(intercept).toBeCloseTo(10);
  });

  it('continues a straight line and prefers a trend model', () => {
    const f = forecast([100, 200, 300, 400, 500, 600, 700, 800])!;
    expect(f.model).not.toBe('3-month average');
    expect(f.points.map((p) => Math.round(p.value))).toEqual([900, 1000, 1100]);
  });

  it('never forecasts below zero, and widens the range over time', () => {
    const f = forecast([900, 700, 800, 400, 500, 100, 150, 0])!;
    for (const p of f.points) expect(p.low >= 0 && p.low <= p.value && p.value <= p.high).toBe(true);
    const noisy = forecast([900, 700, 1000, 800, 950, 760, 990])!;
    const widths = noisy.points.map((p) => p.high - p.value);
    expect(widths[2]!).toBeGreaterThan(widths[0]!);
  });

  it('refuses to forecast from too little or empty history', () => {
    expect(forecast([1, 2, 3, 4, 5])).toBeNull();
    expect(forecast([0, 0, 0, 0, 0, 0])).toBeNull();
  });

  it('flags only the far-too-high amount', () => {
    const amounts = [1000, 1100, 900, 1050, 950, 1200, 1000, 980, 25000, 100];
    expect(highOutliers(amounts, (a) => a).map((r) => r.item)).toEqual([25000]);
    expect(highOutliers([1, 1, 900], (a) => a)).toEqual([]);
    expect(highOutliers(Array(10).fill(500) as number[], (a) => a)).toEqual([]);
  });

  it('classifies vendors by running share', () => {
    const rows = pareto([{ name: 'c', value: 5 }, { name: 'a', value: 80 }, { name: 'b', value: 15 }]);
    expect(rows.map((r) => [r.name, r.tier])).toEqual([['a', 'A'], ['b', 'B'], ['c', 'C']]);
    expect(rows[2]!.cumulative).toBeCloseTo(1);
    expect(pareto([])).toEqual([]);
  });
});
