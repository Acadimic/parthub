import type { ExploreChart, IExploreSlider, IProblemExplore } from '../../interfaces';
import {
  bestLine,
  correlationOf,
  gapOf,
  pointsOf,
  randomFrom,
  shuffledGaps,
  squaredError,
  complexityData,
  meanSquaredError,
  polynomialFit,
} from './explore-math.util';

/**
 * The charts of an `explore` problem: what each one's settings are called, and the numbers it reads
 * out. The reader draws from these same functions, so a chart and its readout cannot disagree, and
 * a build script can work out which slider positions answer a question.
 */
export const EXPLORE_CHARTS = [
  'outlier',
  'normal',
  'binomial',
  'bayes',
  'sampling',
  'threshold',
  'flips',
  'means',
  'intervals',
  'likelihood',
  'posterior',
  'fit',
  'point',
  'shuffle',
  'complexity',
] as const;

export const EXPLORE_CHART_LABELS: Record<ExploreChart, string> = {
  outlier: 'Mean and median as one value moves',
  normal: 'Normal curve with a shaded share',
  binomial: 'Binomial bars',
  bayes: 'A test for a condition',
  sampling: 'Spread of a sample mean',
  threshold: 'Classifier threshold',
  flips: 'Coin flips, drawn a few at a time',
  means: 'Sample means, drawn one sample at a time',
  intervals: 'Confidence intervals, drawn one sample at a time',
  likelihood: 'How likely the data is under each coin',
  posterior: 'A belief before and after the data',
  fit: 'A line fitted by hand',
  point: 'One point moves the best line',
  shuffle: 'A shuffle test of two groups',
  complexity: 'A curve of rising complexity, on training and test points',
};

interface IExploreSetting {
  default: number;
  min: number;
  max: number;
  isWhole: boolean;
}

const setting = (fallback: number, min: number, max: number): IExploreSetting => ({
  default: fallback,
  min,
  max,
  isWhole: false,
});
const count = (fallback: number, min: number, max: number): IExploreSetting => ({
  default: fallback,
  min,
  max,
  isWhole: true,
});

const ANY = 1_000_000;

/** Every setting a chart reads, with its default and the limits a spec must stay inside. */
export const EXPLORE_SETTINGS: Record<ExploreChart, Record<string, IExploreSetting>> = {
  /** `x` is the one value that moves; the rest come from `data`. */
  outlier: { x: setting(0, -ANY, ANY) },
  /** The share of the curve between `from` and `to`. */
  normal: {
    mean: setting(0, -ANY, ANY),
    sd: setting(1, 0.01, ANY),
    from: setting(-1, -ANY, ANY),
    to: setting(1, -ANY, ANY),
  },
  /** `k` highlights "k or more successes"; 0 highlights nothing. */
  binomial: { n: count(10, 1, 40), p: setting(0.5, 0, 1), k: count(0, 0, 40) },
  /** `prior` is how common the condition is, `hit` the chance an ill person tests positive, `alarm` a well one. */
  bayes: { prior: setting(0.01, 0.001, 0.999), hit: setting(0.9, 0, 1), alarm: setting(0.05, 0, 1) },
  sampling: { mean: setting(70, -ANY, ANY), sd: setting(10, 0.01, ANY), n: count(25, 1, 400) },
  /** `t` is the cut-off score, `gap` how far apart the two groups' scores sit, `share` the positives' share. */
  threshold: { t: setting(0.5, 0, 1), gap: setting(0.3, 0, 0.5), share: setting(0.5, 0.05, 0.95) },
  /** `draws` coin flips with chance `p` of heads. */
  flips: { draws: count(0, 0, 2000), p: setting(0.5, 0, 1), seed: count(1, 1, ANY) },
  /** `draws` samples of `size` values each, from a population with a long right tail. */
  means: { draws: count(0, 0, 500), size: count(25, 1, 100), seed: count(1, 1, ANY) },
  /** `draws` samples of `size`, each giving an interval for the mean at confidence `level`. */
  intervals: {
    draws: count(0, 0, 100),
    size: count(25, 2, 100),
    level: setting(0.95, 0.5, 0.999),
    seed: count(1, 1, ANY),
  },
  /** How likely `k` heads in `n` flips are for a coin whose chance of heads is `p`. */
  likelihood: { p: setting(0.5, 0.01, 0.99), n: count(10, 1, 200), k: count(7, 0, 200) },
  /** A Beta(`a`, `b`) belief about a coin, then `n` flips of which the share `rate` are heads. */
  posterior: { a: setting(1, 0.5, 200), b: setting(1, 0.5, 200), n: count(0, 0, 500), rate: setting(0.7, 0, 1) },
  /** The learner's own line through the points in `data`. */
  fit: { slope: setting(0, -ANY, ANY), intercept: setting(0, -ANY, ANY) },
  /** One extra point at (`x`, `y`), joined to the points in `data`; it can be dragged on the chart. */
  point: { x: setting(0, -ANY, ANY), y: setting(0, -ANY, ANY) },
  /** `draws` reshuffles of `data`, whose first `split` values are one group and the rest the other. */
  shuffle: { draws: count(0, 0, 1000), split: count(1, 1, 39), seed: count(1, 1, ANY) },
  /** A polynomial of this `degree` fitted to 12 training points; 12 more points test it. */
  complexity: { degree: count(1, 1, 9), seed: count(1, 1, ANY) },
};

/** The charts that read `data`, how many numbers each takes, and whether they are x, y pairs. */
export const EXPLORE_DATA: Partial<Record<ExploreChart, { min: number; max: number; isPairs: boolean }>> = {
  outlier: { min: 3, max: 30, isPairs: false },
  fit: { min: 6, max: 40, isPairs: true },
  point: { min: 6, max: 40, isPairs: true },
  shuffle: { min: 4, max: 40, isPairs: false },
};

/** People in the `bayes` picture and cases in the `threshold` one: round numbers a learner can hold. */
export const EXPLORE_BAYES_PEOPLE = 10_000;
export const EXPLORE_THRESHOLD_CASES = 200;
/** How widely each group's scores spread in the `threshold` chart. */
export const EXPLORE_SCORE_SD = 0.12;

/**
 * The setting a learner raises with a button, not a slider: each press draws more of the same random
 * run. A run depends only on its `seed`, so everyone sees the same draws and an answer can be marked.
 */
export const EXPLORE_DRAWS = 'draws';

/** The `means` population: waiting times with mean 10 and a long right tail. */
export const EXPLORE_MEANS_POPULATION = { mean: 10, sd: 10, high: 40 };
/** The `intervals` population: normal, with a spread the learner is told. */
export const EXPLORE_INTERVALS_POPULATION = { mean: 50, sd: 10 };

export type ExploreValues = Record<string, number>;

/** The chart's settings for these slider positions: defaults, then `fixed`, then the sliders. */
export const exploreValuesOf = (problem: IProblemExplore, sliders: ExploreValues): ExploreValues => ({
  ...Object.fromEntries(Object.entries(EXPLORE_SETTINGS[problem.chart]).map(([name, entry]) => [name, entry.default])),
  ...problem.fixed,
  ...sliders,
});

/** The slider stop nearest `target` that lies within `tolerance` of it, or null when no stop does. */
export const exploreStopNear = (
  slider: Pick<IExploreSlider, 'from' | 'to' | 'step'>,
  target: number,
  tolerance: number,
): number | null => {
  const last = Math.round((slider.to - slider.from) / slider.step);
  const nearest = Math.min(last, Math.max(0, Math.round((target - slider.from) / slider.step)));
  const stops = [nearest - 1, nearest, nearest + 1]
    .filter((index) => index >= 0 && index <= last)
    .map((index) => Number((slider.from + index * slider.step).toPrecision(12)))
    .filter((stop) => Math.abs(stop - target) <= tolerance + 1e-9)
    .sort((one, other) => Math.abs(one - target) - Math.abs(other - target));
  return stops.length ? stops[0] : null;
};

/** Where each slider starts. */
export const exploreStartOf = (problem: IProblemExplore): ExploreValues =>
  Object.fromEntries(problem.sliders.map((slider) => [slider.name, slider.start]));

export const normalPdf = (x: number, mean: number, sd: number): number =>
  Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));

/** Normal CDF (Abramowitz–Stegun 7.1.26; error under 1.5e-7). */
export const normalCdf = (x: number, mean: number, sd: number): number => {
  const z = (x - mean) / (sd * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return 0.5 * (1 + Math.sign(z) * (1 - poly * Math.exp(-z * z)));
};

/** P(X = k) for a binomial; built up by multiplying, so it stays exact enough to n = 40. */
export const binomialPmf = (n: number, p: number, k: number): number => {
  if (k < 0 || k > n) return 0;
  let ways = 1;
  for (let i = 1; i <= k; i += 1) ways = (ways * (n - k + i)) / i;
  return ways * p ** k * (1 - p) ** (n - k);
};

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export const meanOf = (values: number[]): number => sum(values) / values.length;

export const medianOf = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** The four cells of the `threshold` chart's confusion matrix, as whole cases. */
export const thresholdCounts = (values: ExploreValues) => {
  const positives = Math.round(EXPLORE_THRESHOLD_CASES * values.share);
  const negatives = EXPLORE_THRESHOLD_CASES - positives;
  const tp = Math.round(positives * (1 - normalCdf(values.t, 0.5 + values.gap / 2, EXPLORE_SCORE_SD)));
  const fp = Math.round(negatives * (1 - normalCdf(values.t, 0.5 - values.gap / 2, EXPLORE_SCORE_SD)));
  return { tp, fp, fn: positives - tp, tn: negatives - fp };
};

/** The people of the `bayes` chart who test positive: ill and rightly flagged, well and wrongly flagged. */
export const bayesCounts = (values: ExploreValues) => {
  const ill = EXPLORE_BAYES_PEOPLE * values.prior;
  const truePositive = Math.round(ill * values.hit);
  const falsePositive = Math.round((EXPLORE_BAYES_PEOPLE - ill) * values.alarm);
  return { ill: Math.round(ill), truePositive, falsePositive };
};

const sdOf = (values: number[]): number => {
  const mean = meanOf(values);
  return Math.sqrt(sum(values.map((value) => (value - mean) ** 2)) / (values.length - 1));
};

/** Heads so far after each flip of the `flips` run: `[1, 1, 2, …]`. */
export const flipsRun = (values: ExploreValues): number[] => {
  const random = randomFrom(values.seed);
  let heads = 0;
  return Array.from({ length: values.draws }, () => (heads += random() < values.p ? 1 : 0));
};

/** The mean of each sample of the `means` run. */
export const meansRun = (values: ExploreValues): number[] => {
  const random = randomFrom(values.seed);
  const one = () => -EXPLORE_MEANS_POPULATION.mean * Math.log(1 - random());
  return Array.from({ length: values.draws }, () => meanOf(Array.from({ length: values.size }, one)));
};

/** z with `level` of the normal curve between −z and z, found by halving. */
const zFor = (level: number): number => {
  let low = 0;
  let high = 6;
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    if (2 * normalCdf(middle, 0, 1) - 1 < level) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
};

export interface IExploreInterval {
  low: number;
  high: number;
  isHit: boolean;
}

/** One interval per sample of the `intervals` run: sample mean ± z × sd ÷ √size. */
export const intervalsRun = (values: ExploreValues): IExploreInterval[] => {
  const random = randomFrom(values.seed);
  const { mean, sd } = EXPLORE_INTERVALS_POPULATION;
  const normal = () => mean + sd * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const margin = (zFor(values.level) * sd) / Math.sqrt(values.size);
  return Array.from({ length: values.draws }, () => {
    const centre = meanOf(Array.from({ length: values.size }, normal));
    return { low: centre - margin, high: centre + margin, isHit: Math.abs(centre - mean) <= margin };
  });
};

/** Heads and tails seen in the `posterior` chart. */
export const posteriorCounts = (values: ExploreValues) => {
  const heads = Math.round(values.n * values.rate);
  return { heads, tails: values.n - heads };
};

export interface IExploreReadout {
  key: string;
  label: string;
  value: number;
  /** The value as the learner reads it: `68.3%`, `2.5`. */
  text: string;
}

const round = (value: number, places: number): string => String(Number(value.toFixed(places)));
const percent = (value: number): string => `${round(value * 100, 1)}%`;
const share = (part: number, whole: number): number => (whole ? part / whole : 0);

const READOUTS: Record<ExploreChart, (values: ExploreValues, data: number[]) => IExploreReadout[]> = {
  outlier: (values, data) => {
    const all = [...data, values.x];
    return [
      { key: 'mean', label: 'Mean', value: meanOf(all), text: round(meanOf(all), 1) },
      { key: 'median', label: 'Median', value: medianOf(all), text: round(medianOf(all), 1) },
    ];
  },
  normal: (values) => {
    const low = Math.min(values.from, values.to);
    const high = Math.max(values.from, values.to);
    const area = normalCdf(high, values.mean, values.sd) - normalCdf(low, values.mean, values.sd);
    return [
      { key: 'area', label: `Share between ${round(low, 2)} and ${round(high, 2)}`, value: area, text: percent(area) },
    ];
  },
  binomial: (values) => {
    const atLeast = sum(
      Array.from({ length: values.n + 1 }, (_unused, k) => (k >= values.k ? binomialPmf(values.n, values.p, k) : 0)),
    );
    const expected = values.n * values.p;
    return [
      { key: 'expected', label: 'Expected successes', value: expected, text: round(expected, 2) },
      ...(values.k > 0
        ? [{ key: 'atLeast', label: `Chance of ${values.k} or more`, value: atLeast, text: percent(atLeast) }]
        : []),
    ];
  },
  bayes: (values) => {
    const { truePositive, falsePositive } = bayesCounts(values);
    const posterior = share(truePositive, truePositive + falsePositive);
    return [
      { key: 'truePositive', label: 'Positive and ill', value: truePositive, text: String(truePositive) },
      { key: 'falsePositive', label: 'Positive but well', value: falsePositive, text: String(falsePositive) },
      { key: 'posterior', label: 'Ill, given a positive test', value: posterior, text: percent(posterior) },
    ];
  },
  sampling: (values) => {
    const error = values.sd / Math.sqrt(values.n);
    return [{ key: 'error', label: 'Standard error of the mean', value: error, text: round(error, 2) }];
  },
  threshold: (values) => {
    const { tp, fp, fn } = thresholdCounts(values);
    return [
      { key: 'caught', label: 'Positives flagged', value: tp, text: String(tp) },
      { key: 'alarms', label: 'Negatives flagged', value: fp, text: String(fp) },
      { key: 'precision', label: 'Precision', value: share(tp, tp + fp), text: percent(share(tp, tp + fp)) },
      { key: 'recall', label: 'Recall', value: share(tp, tp + fn), text: percent(share(tp, tp + fn)) },
    ];
  },
  flips: (values) => {
    const run = flipsRun(values);
    const heads = run.length ? run[run.length - 1] : 0;
    return [
      { key: 'flips', label: 'Flips', value: values.draws, text: String(values.draws) },
      { key: 'heads', label: 'Heads', value: heads, text: String(heads) },
      {
        key: 'share',
        label: 'Share of heads',
        value: share(heads, values.draws),
        text: values.draws ? percent(share(heads, values.draws)) : '–',
      },
    ];
  },
  means: (values) => {
    const means = meansRun(values);
    const centre = means.length ? meanOf(means) : 0;
    const spread = means.length > 1 ? sdOf(means) : 0;
    return [
      { key: 'samples', label: 'Samples', value: values.draws, text: String(values.draws) },
      { key: 'centre', label: 'Mean of the sample means', value: centre, text: means.length ? round(centre, 2) : '–' },
      {
        key: 'spread',
        label: 'SD of the sample means',
        value: spread,
        text: means.length > 1 ? round(spread, 2) : '–',
      },
    ];
  },
  intervals: (values) => {
    const hits = intervalsRun(values).filter((interval) => interval.isHit).length;
    return [
      { key: 'intervals', label: 'Intervals', value: values.draws, text: String(values.draws) },
      { key: 'hits', label: 'Caught the true mean', value: hits, text: String(hits) },
      { key: 'misses', label: 'Missed it', value: values.draws - hits, text: String(values.draws - hits) },
    ];
  },
  likelihood: (values) => {
    const chance = binomialPmf(values.n, values.p, values.k);
    return [
      {
        key: 'chance',
        label: `Chance of ${values.k} heads in ${values.n}`,
        value: chance,
        text: `${round(chance * 100, 2)}%`,
      },
      { key: 'log', label: 'Log of that chance', value: Math.log(chance), text: round(Math.log(chance), 2) },
    ];
  },
  posterior: (values) => {
    const { heads, tails } = posteriorCounts(values);
    const before = values.a / (values.a + values.b);
    const after = (values.a + heads) / (values.a + values.b + heads + tails);
    return [
      { key: 'heads', label: 'Heads', value: heads, text: String(heads) },
      { key: 'tails', label: 'Tails', value: tails, text: String(tails) },
      { key: 'before', label: 'Belief before (mean)', value: before, text: round(before, 3) },
      { key: 'after', label: 'Belief after (mean)', value: after, text: round(after, 3) },
    ];
  },
  fit: (values, data) => {
    const points = pointsOf(data);
    const error = squaredError(points, { slope: values.slope, intercept: values.intercept });
    const least = squaredError(points, bestLine(points));
    return [
      { key: 'error', label: 'Sum of squared errors', value: error, text: round(error, 1) },
      { key: 'least', label: 'Smallest possible', value: least, text: round(least, 1) },
    ];
  },
  point: (values, data) => {
    const points = [...pointsOf(data), { x: values.x, y: values.y }];
    const r = correlationOf(points);
    const { slope } = bestLine(points);
    return [
      { key: 'r', label: 'Correlation r', value: r, text: round(r, 2) },
      { key: 'slope', label: 'Slope of the best line', value: slope, text: round(slope, 2) },
    ];
  },
  shuffle: (values, data) => {
    const real = gapOf(data, values.split);
    const far = shuffledGaps(data, values.split, values.draws, values.seed).filter(
      (gap) => Math.abs(gap) >= Math.abs(real) - 1e-9,
    ).length;
    const part = share(far, values.draws);
    return [
      { key: 'real', label: 'Real gap between the groups', value: real, text: round(real, 2) },
      { key: 'shuffles', label: 'Shuffles', value: values.draws, text: String(values.draws) },
      { key: 'far', label: 'Gaps at least that big', value: far, text: String(far) },
      { key: 'share', label: 'Share of shuffles', value: part, text: values.draws ? percent(part) : '–' },
    ];
  },
  complexity: (values) => {
    const { train, test } = complexityData(values.seed);
    const predict = polynomialFit(train, values.degree);
    const seen = meanSquaredError(train, predict);
    const unseen = meanSquaredError(test, predict);
    return [
      { key: 'train', label: 'Training error', value: seen, text: round(seen, 3) },
      { key: 'test', label: 'Test error', value: unseen, text: round(unseen, 3) },
    ];
  },
};

/** The numbers a chart prints under itself for these settings. */
export const exploreReadouts = (chart: ExploreChart, values: ExploreValues, data: number[]): IExploreReadout[] =>
  READOUTS[chart](values, data);
