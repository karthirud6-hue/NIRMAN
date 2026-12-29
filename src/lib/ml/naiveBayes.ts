/**
 * Multinomial Naive Bayes text classifier with additive (Lidstone) smoothing.
 *
 *   P(label | words) ∝ P(label) × Π P(word | label)
 *   P(word | label)  = (count(word, label) + α) / (total words in label + α × vocabulary size)
 *
 * α = 1 is Laplace smoothing. With only a few short examples per label it flattens the probabilities
 * too much, so the models in this app use a smaller α.
 * Work happens in log space so long texts cannot underflow to zero.
 */
export type Example = { text: string; label: string; weight?: number };
export type Prediction = {
  label: string;
  /** Posterior probability of the label, 0 to 1. */
  confidence: number;
  /** Words from the text that the model has seen before, most persuasive first. */
  evidence: string[];
  /** Words the model has never seen, which it had to ignore. */
  unknown: string[];
};

const STOP_WORDS = new Set(
  'a about all am an and any are as at be been by can could did do does for from get give had has have how i in is it its me much many my of on or our please should show so tell that the their them there these this to us was we were what when which who why will with would you your nos no rs inr'.split(' '),
);

/** Lower-cases, drops numbers and filler words, and strips simple plurals. */
export function tokenize(text: string): string[] {
  return (text.toLowerCase().normalize('NFKC').match(/\p{L}[\p{L}\p{M}]*/gu) ?? [])
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
    .map((w) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

export class NaiveBayes {
  private labels = new Map<string, { docs: number; words: number; counts: Map<string, number> }>();
  private vocabulary = new Set<string>();
  private docs = 0;

  constructor(
    examples: Example[],
    private alpha = 1,
  ) {
    for (const { text, label, weight = 1 } of examples) {
      const tokens = tokenize(text);
      if (tokens.length === 0) continue;
      let entry = this.labels.get(label);
      if (!entry) this.labels.set(label, (entry = { docs: 0, words: 0, counts: new Map() }));
      entry.docs += weight;
      this.docs += weight;
      for (const t of tokens) {
        this.vocabulary.add(t);
        entry.words += weight;
        entry.counts.set(t, (entry.counts.get(t) ?? 0) + weight);
      }
    }
  }

  /** Returns null when no word of the text was seen in training: better no answer than a guess. */
  predict(text: string): Prediction | null {
    const tokens = tokenize(text);
    const known = tokens.filter((t) => this.vocabulary.has(t));
    if (known.length === 0) return null;
    const logP = (entry: { words: number; counts: Map<string, number> }, token: string) =>
      Math.log(((entry.counts.get(token) ?? 0) + this.alpha) / (entry.words + this.alpha * this.vocabulary.size));

    const scores = [...this.labels].map(([label, entry]) => ({
      label,
      entry,
      score: known.reduce((sum, t) => sum + logP(entry, t), Math.log(entry.docs / this.docs)),
    }));
    scores.sort((a, b) => b.score - a.score);
    const best = scores[0]!;
    const total = scores.reduce((sum, s) => sum + Math.exp(s.score - best.score), 0);
    const evidence = [...new Set(known)]
      .filter((t) => best.entry.counts.has(t))
      .sort((a, b) => logP(best.entry, b) - logP(best.entry, a));
    return { label: best.label, confidence: 1 / total, evidence, unknown: [...new Set(tokens.filter((t) => !this.vocabulary.has(t)))] };
  }
}
