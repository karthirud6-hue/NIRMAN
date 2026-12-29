import type { ExpenseCategory } from '../../features/finance/constants';
import { NaiveBayes, type Example } from './naiveBayes';

/** Starter vocabulary, so suggestions work before the business has any history of its own. */
const SEED: Record<ExpenseCategory, string[]> = {
  material: ['cement bags', 'opc ppc cement', 'steel tmt bars', 'river sand', 'm sand msand', 'bricks', 'aac blocks', 'aggregate jalli gravel', 'tiles granite marble', 'paint primer putty', 'plywood timber wood', 'pvc pipes fittings', 'electrical wire cable switches', 'binding wire nails', 'ready mix concrete rmc', 'doors windows glass', 'waterproofing chemical'],
  labour: ['mason wages', 'labour payment', 'weekly wages workers', 'helper coolie', 'carpenter wages', 'bar bender wages', 'mestri payment', 'painter wages', 'overtime workers', 'daily wage'],
  equipment: ['jcb hire', 'excavator rental', 'concrete mixer rent', 'crane hire', 'scaffolding rent', 'vibrator machine', 'machine repair', 'drill tools purchase', 'generator rent', 'centering shuttering rent'],
  subcontract: ['plumbing contractor', 'electrical contractor', 'subcontract work', 'contractor running bill', 'piling contractor', 'flooring contractor', 'false ceiling contractor', 'fabrication contractor'],
  transport: ['lorry freight', 'transport charges', 'tempo delivery', 'truck unloading', 'loading unloading charges', 'vehicle hire', 'debris removal trip'],
  fuel: ['diesel', 'petrol', 'diesel for generator', 'diesel for jcb', 'fuel for vehicle', 'engine oil lubricant'],
  site_overhead: ['site office rent', 'electricity bill', 'water tanker', 'tea snacks', 'security watchman', 'safety helmet gloves', 'internet mobile recharge', 'stationery printing', 'cleaning site'],
  professional_fees: ['architect fees', 'structural engineer consultant', 'soil test report', 'survey fees', 'legal advocate fees', 'auditor accountant fees', 'design consultancy'],
  permits_fees: ['building approval', 'plan sanction corporation', 'permit license fee', 'registration stamp duty', 'cmda dtcp approval', 'connection deposit eb', 'property tax', 'government challan'],
  other_expense: ['miscellaneous', 'sundry expense', 'pooja ceremony', 'donation', 'gift'],
};

const SEED_EXAMPLES: Example[] = Object.entries(SEED).flatMap(([label, texts]) => texts.map((text) => ({ text, label })));
/** The business's own wording counts for more than the starter vocabulary. */
const HISTORY_WEIGHT = 3;
const SMOOTHING = 0.2;
const MIN_CONFIDENCE = 0.4;

type Labelled = { description: string; category: string };

export function trainCategoryModel(history: Labelled[]) {
  return new NaiveBayes([...SEED_EXAMPLES, ...history.map((h) => ({ text: h.description, label: h.category, weight: HISTORY_WEIGHT }))], SMOOTHING);
}

/** A suggestion the user can accept or ignore; null when the model is not sure enough. */
export function suggestCategory(model: NaiveBayes, description: string) {
  const p = model.predict(description);
  return p && p.confidence >= MIN_CONFIDENCE && p.evidence.length > 0 ? p : null;
}

export type ModelScore = { tested: number; answered: number; correct: number; baselineCorrect: number };

/**
 * k-fold cross-validation: every entry is predicted by a model that never saw it.
 * The baseline always answers with the most common category in the training part.
 */
export function evaluateCategoryModel(history: Labelled[], folds = 5): ModelScore | null {
  if (history.length < 20) return null;
  const score: ModelScore = { tested: history.length, answered: 0, correct: 0, baselineCorrect: 0 };
  for (let k = 0; k < folds; k++) {
    const train = history.filter((_, i) => i % folds !== k);
    const model = trainCategoryModel(train);
    const counts = new Map<string, number>();
    for (const t of train) counts.set(t.category, (counts.get(t.category) ?? 0) + 1);
    const common = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    history.forEach((h, i) => {
      if (i % folds !== k) return;
      if (h.category === common) score.baselineCorrect++;
      const p = suggestCategory(model, h.description);
      if (!p) return;
      score.answered++;
      if (p.label === h.category) score.correct++;
    });
  }
  return score;
}
