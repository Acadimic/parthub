import type { ExploreChart as ExploreChartName } from '@repo/shared/interfaces';
import {
  bayesCounts,
  binomialPmf,
  EXPLORE_BAYES_PEOPLE,
  EXPLORE_SCORE_SD,
  type ExploreValues,
  meanOf,
  medianOf,
  normalPdf,
} from '@repo/shared/utils';
import type { ReactNode } from 'react';
import { FlipsChart, IntervalsChart, MeansChart, ShuffleChart } from './ExploreDrawCharts';
import { ComplexityChart, FitChart, LikelihoodChart, PointChart, PosteriorChart } from './ExploreFitCharts';
import {
  area,
  Axis,
  BASE,
  HEIGHT,
  Label,
  LEFT,
  outline,
  RIGHT,
  ticksOf,
  tidy,
  TOP,
  WIDTH,
  xScale,
} from './ExploreParts';

/** The span each setting can take: a slider's range, or one value twice when it is fixed. */
export type ExploreRanges = Record<string, [number, number]>;

export interface IExploreChartProps {
  chart: ExploreChartName;
  values: ExploreValues;
  ranges: ExploreRanges;
  data: number[];
  /** Called with new settings when the learner drags something on the chart itself. */
  onMove: (values: ExploreValues) => void;
}

type IChartProps = Omit<IExploreChartProps, 'chart'>;

/** The side of a marker its label goes on, so it never runs off the picture. */
const anchorAt = (x: number): 'start' | 'end' => (x > WIDTH / 2 ? 'end' : 'start');
const side = (x: number): 1 | -1 => (x > WIDTH / 2 ? -1 : 1);

/** A dot plot where one value moves, with the mean and the median marked. */
const OutlierChart = ({ values, ranges, data }: IChartProps) => {
  const all = [...data, values.x];
  const low = Math.min(...data, ranges.x[0]);
  const high = Math.max(...data, ranges.x[1]);
  const pad = (high - low) * 0.04;
  const x = xScale(low - pad, high + pad);
  const bin = (high - low) / 30;
  const stacks = new Map<number, number>();
  const mean = meanOf(all);
  const median = medianOf(all);
  const dots = all.map((value, index) => {
    const slot = Math.round(value / bin);
    const level = stacks.get(slot) ?? 0;
    stacks.set(slot, level + 1);
    // Drawn at its slot, so values that share one stack instead of overlapping.
    return { at: slot * bin, level, isMoved: index === all.length - 1 };
  });
  return (
    <>
      <Axis low={low - pad} high={high + pad} ticks={ticksOf(low, high)} />
      {dots.map((dot, index) => (
        <circle
          key={index}
          cx={x(dot.at)}
          cy={BASE - 8 - dot.level * 12}
          r={dot.isMoved ? 7 : 5.5}
          className={dot.isMoved ? 'fill-warning stroke-foreground' : 'fill-primary'}
          strokeWidth={dot.isMoved ? 1.5 : 0}
        />
      ))}
      <line x1={x(mean)} x2={x(mean)} y1={TOP + 6} y2={BASE} className="stroke-foreground" strokeWidth={2} />
      <line
        x1={x(median)}
        x2={x(median)}
        y1={TOP + 6}
        y2={BASE}
        className="stroke-foreground"
        strokeWidth={2}
        strokeDasharray="5 4"
      />
      {/* One row each, so the two never collide when the lines are close together. */}
      <Label x={x(mean) + side(x(mean)) * 5} y={TOP + 2} anchor={anchorAt(x(mean))} className="fill-foreground">
        mean
      </Label>
      <Label x={x(median) + side(x(median)) * 5} y={TOP + 16} anchor={anchorAt(x(median))} className="fill-foreground">
        median
      </Label>
    </>
  );
};

/** A normal curve with the share between two values shaded. The axis stays put while the curve moves. */
const NormalChart = ({ values, ranges }: IChartProps) => {
  const low = ranges.mean[0] - 3.5 * ranges.sd[1];
  const high = ranges.mean[1] + 3.5 * ranges.sd[1];
  const x = xScale(low, high);
  const peak = normalPdf(0, 0, ranges.sd[0]);
  const y = (value: number) => BASE - (normalPdf(value, values.mean, values.sd) / peak) * (BASE - TOP - 14);
  const from = Math.max(low, Math.min(values.from, values.to));
  const to = Math.min(high, Math.max(values.from, values.to));
  return (
    <>
      {to > from ? <path d={area({ height: y, from, to, x })} className="fill-primary/25" /> : null}
      <path
        d={outline({ height: y, from: low, to: high, x })}
        fill="none"
        className="stroke-primary"
        strokeWidth={2.5}
      />
      <line
        x1={x(values.mean)}
        x2={x(values.mean)}
        y1={y(values.mean)}
        y2={BASE}
        className="stroke-foreground"
        strokeWidth={1.5}
        strokeDasharray="4 4"
      />
      <Axis low={low} high={high} ticks={ticksOf(low, high)} />
      <Label x={x(values.mean)} y={y(values.mean) - 6} anchor="middle" className="fill-foreground">
        mean {tidy(values.mean)}
      </Label>
    </>
  );
};

/**
 * How one person's value spreads, against how the mean of n people spreads. Both curves are drawn
 * to a fixed height, so what compares is their width; true heights would flatten one of them.
 */
const SamplingChart = ({ values, ranges }: IChartProps) => {
  const spread = ranges.sd[1];
  const low = ranges.mean[0] - 3.5 * spread;
  const high = ranges.mean[1] + 3.5 * spread;
  const x = xScale(low, high);
  const error = values.sd / Math.sqrt(values.n);
  const bell = (sd: number, tall: number) => (value: number) =>
    BASE - Math.exp(-0.5 * ((value - values.mean) / sd) ** 2) * (BASE - TOP - 14) * tall;
  const one = bell(values.sd, 0.55);
  const many = bell(error, 1);
  return (
    <>
      <path d={area({ height: many, from: low, to: high, x })} className="fill-primary/20" />
      <path
        d={outline({ height: many, from: low, to: high, x })}
        fill="none"
        className="stroke-primary"
        strokeWidth={2.5}
      />
      <path
        d={outline({ height: one, from: low, to: high, x })}
        fill="none"
        className="stroke-foreground"
        strokeWidth={2}
        strokeDasharray="6 4"
      />
      <Axis low={low} high={high} ticks={ticksOf(low, high)} />
      <Label
        x={x(values.mean - 1.9 * values.sd)}
        y={one(values.mean - 1.9 * values.sd) - 8}
        anchor="middle"
        className="fill-foreground"
      >
        one person
      </Label>
      <Label x={x(values.mean)} y={many(values.mean) - 6} anchor="middle" className="fill-primary">
        mean of {values.n}
      </Label>
    </>
  );
};

/** Bars for each number of successes; "k or more" is the outlined part. */
const BinomialChart = ({ values, ranges }: IChartProps) => {
  const most = ranges.n[1];
  const x = xScale(-0.7, most + 0.7);
  const bars = Array.from({ length: values.n + 1 }, (_unused, k) => binomialPmf(values.n, values.p, k));
  const tallest = Math.max(0.15, ...bars);
  const width = Math.min(26, (x(1) - x(0)) * 0.7);
  const labelEvery = [1, 2, 5].find((every) => most / every <= 12) ?? 10;
  return (
    <>
      {bars.map((chance, k) => {
        const height = (chance / tallest) * (BASE - TOP);
        const isCounted = values.k > 0 && k >= values.k;
        return (
          <rect
            key={k}
            x={x(k) - width / 2}
            y={BASE - height}
            width={width}
            height={height}
            className={isCounted ? 'fill-warning/50 stroke-foreground' : 'fill-primary/30 stroke-primary'}
            strokeWidth={isCounted ? 2 : 1}
          />
        );
      })}
      <Axis
        low={-0.7}
        high={most + 0.7}
        ticks={Array.from({ length: most + 1 }, (_unused, k) => k).filter((k) => k % labelEvery === 0)}
      />
    </>
  );
};

interface ISplitBarProps {
  y: number;
  title: string;
  left: { count: number; name: string };
  right: { count: number; name: string };
}

/** One bar cut in two by count, each part named underneath with its number. */
const SplitBar = ({ y, title, left, right }: ISplitBarProps) => {
  const total = left.count + right.count;
  const cut = total ? LEFT + (left.count / total) * (RIGHT - LEFT) : LEFT;
  return (
    <g>
      <text x={LEFT} y={y - 7} fontSize={12} fontWeight={700} className="fill-foreground">
        {title}
      </text>
      <rect
        x={LEFT}
        y={y}
        width={RIGHT - LEFT}
        height={30}
        className="fill-muted stroke-foreground"
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <rect
        x={LEFT}
        y={y}
        width={cut - LEFT}
        height={30}
        className="fill-primary stroke-foreground"
        strokeWidth={1.5}
      />
      <text x={LEFT} y={y + 46} fontSize={11.5} className="fill-foreground">
        {left.name}: {left.count.toLocaleString('en-IN')}
      </text>
      <text x={RIGHT} y={y + 46} fontSize={11.5} textAnchor="end" className="fill-foreground">
        {right.name}: {right.count.toLocaleString('en-IN')}
      </text>
    </g>
  );
};

/** Everyone, then everyone who tests positive: how many of the second bar are really ill. */
const BayesChart = ({ values }: IChartProps) => {
  const { ill, truePositive, falsePositive } = bayesCounts(values);
  return (
    <>
      <SplitBar
        y={30}
        title={`${EXPLORE_BAYES_PEOPLE.toLocaleString('en-IN')} people`}
        left={{ count: ill, name: 'ill (solid)' }}
        right={{ count: EXPLORE_BAYES_PEOPLE - ill, name: 'well' }}
      />
      <SplitBar
        y={130}
        title="Those who test positive"
        left={{ count: truePositive, name: 'ill (solid)' }}
        right={{ count: falsePositive, name: 'well' }}
      />
    </>
  );
};

/** Scores of two groups and a cut-off: everything to its right is flagged. */
const ThresholdChart = ({ values, ranges }: IChartProps) => {
  const x = xScale(0, 1);
  const centre = { negative: 0.5 - values.gap / 2, positive: 0.5 + values.gap / 2 };
  const peak = normalPdf(0, 0, EXPLORE_SCORE_SD) * Math.max(ranges.share[1], 1 - ranges.share[0]);
  const yOf = (mean: number, weight: number) => (value: number) =>
    BASE - ((normalPdf(value, mean, EXPLORE_SCORE_SD) * weight) / peak) * (BASE - TOP - 16);
  const negative = yOf(centre.negative, 1 - values.share);
  const positive = yOf(centre.positive, values.share);
  return (
    <>
      <path d={area({ height: positive, from: values.t, to: 1, x })} className="fill-primary/30" />
      <path d={area({ height: negative, from: values.t, to: 1, x })} className="fill-warning/50" />
      <path
        d={outline({ height: negative, from: 0, to: 1, x })}
        fill="none"
        className="stroke-foreground"
        strokeWidth={2}
        strokeDasharray="6 4"
      />
      <path
        d={outline({ height: positive, from: 0, to: 1, x })}
        fill="none"
        className="stroke-primary"
        strokeWidth={2.5}
      />
      <line x1={x(values.t)} x2={x(values.t)} y1={TOP - 4} y2={BASE} className="stroke-foreground" strokeWidth={2.5} />
      <Axis low={0} high={1} ticks={[0, 0.2, 0.4, 0.6, 0.8, 1]} />
      <Label x={x(centre.negative)} y={negative(centre.negative) - 6} anchor="middle" className="fill-foreground">
        negatives
      </Label>
      <Label x={x(centre.positive)} y={positive(centre.positive) - 6} anchor="middle" className="fill-primary">
        positives
      </Label>
      <Label
        x={x(values.t) + (anchorAt(x(values.t)) === 'start' ? 6 : -6)}
        y={TOP - 12}
        anchor={anchorAt(x(values.t))}
        className="fill-foreground"
      >
        flagged from {tidy(values.t)} →
      </Label>
    </>
  );
};

const CHARTS: Record<ExploreChartName, (props: IChartProps) => ReactNode> = {
  outlier: OutlierChart,
  normal: NormalChart,
  binomial: BinomialChart,
  bayes: BayesChart,
  sampling: SamplingChart,
  threshold: ThresholdChart,
  flips: FlipsChart,
  means: MeansChart,
  intervals: IntervalsChart,
  likelihood: LikelihoodChart,
  posterior: PosteriorChart,
  fit: FitChart,
  point: PointChart,
  shuffle: ShuffleChart,
  complexity: ComplexityChart,
};

/**
 * The picture of an `explore` problem, redrawn from its settings on every slider move. Drawn in
 * theme colours, so unlike an uploaded figure it is not inverted in dark mode; a second series is
 * always dashed or outlined as well as coloured.
 */
export const ExploreChart = ({ chart, ...props }: IExploreChartProps) => {
  const Chart = CHARTS[chart];
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-hidden="true" className="w-full max-w-xl select-none">
      <Chart {...props} />
    </svg>
  );
};
