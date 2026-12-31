import {
  EXPLORE_INTERVALS_POPULATION,
  EXPLORE_MEANS_POPULATION,
  flipsRun,
  gapOf,
  intervalsRun,
  meansRun,
  shuffledGaps,
} from '@repo/shared/utils';
import type { IExploreChartProps } from './ExploreChart';
import { Axis, BASE, Label, LEFT, RIGHT, ticksOf, TOP, xScale } from './ExploreParts';

type IChartProps = Omit<IExploreChartProps, 'chart'>;

/** The share of heads after each flip, settling towards the coin's true chance. */
export const FlipsChart = ({ values, ranges }: IChartProps) => {
  const most = Math.max(ranges.draws[1], 10);
  const x = xScale(0, most);
  const y = (part: number) => BASE - part * (BASE - TOP);
  const path = flipsRun(values)
    .map((heads, index) => `${index ? 'L' : 'M'}${x(index + 1).toFixed(1)} ${y(heads / (index + 1)).toFixed(1)}`)
    .join(' ');
  return (
    <>
      <Axis low={0} high={most} ticks={ticksOf(0, most)} />
      {[0, 0.5, 1].map((part) => (
        <text key={part} x={LEFT - 2} y={y(part) - 3} fontSize={11} className="fill-muted-foreground">
          {part * 100}%
        </text>
      ))}
      <line
        x1={LEFT}
        x2={RIGHT}
        y1={y(values.p)}
        y2={y(values.p)}
        className="stroke-foreground"
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <Label x={RIGHT} y={y(values.p) - 6} anchor="end" className="fill-foreground">
        true chance
      </Label>
      {path && <path d={path} fill="none" className="stroke-primary" strokeWidth={2} strokeLinejoin="round" />}
    </>
  );
};

const BINS = 40;
const SHELF = 70;

/** The population on a shelf above, and one dot per sample mean stacking up below it. */
export const MeansChart = ({ values }: IChartProps) => {
  const { mean, high } = EXPLORE_MEANS_POPULATION;
  const x = xScale(0, high);
  const width = high / BINS;
  const stacks = new Map<number, number>();
  const dots = meansRun(values).map((value) => {
    const bin = Math.min(BINS - 1, Math.floor(value / width));
    const level = stacks.get(bin) ?? 0;
    stacks.set(bin, level + 1);
    return { bin, level };
  });
  // Tall stacks are squeezed to fit, so the pile keeps its shape at any number of samples.
  const rise = Math.min(7, (BASE - SHELF - 12) / Math.max(1, ...stacks.values()));
  const curve = Array.from({ length: 81 }, (_unused, index) => (index * high) / 80)
    .map(
      (value, index) =>
        `${index ? 'L' : 'M'}${x(value).toFixed(1)} ${(SHELF - 44 * Math.exp(-value / mean)).toFixed(1)}`,
    )
    .join(' ');
  return (
    <>
      <path
        d={`M${LEFT} ${SHELF} ${curve.replace('M', 'L')} L${RIGHT} ${SHELF} Z`}
        className="fill-muted stroke-muted-foreground"
      />
      <Label x={RIGHT} y={TOP + 8} anchor="end" className="fill-muted-foreground">
        the population
      </Label>
      <Axis low={0} high={high} ticks={ticksOf(0, high)} />
      <line
        x1={x(mean)}
        x2={x(mean)}
        y1={TOP}
        y2={BASE}
        className="stroke-foreground"
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <Label x={x(mean) + 5} y={SHELF + 14} anchor="start" className="fill-foreground">
        population mean
      </Label>
      {dots.map((dot, index) => (
        <circle
          key={index}
          cx={x((dot.bin + 0.5) * width)}
          cy={BASE - 4 - dot.level * rise}
          r={Math.min(3.5, rise / 2 + 0.5)}
          className="fill-primary"
        />
      ))}
    </>
  );
};

/** One bar per sample's interval; the ones that miss the true mean are dashed and coloured. */
export const IntervalsChart = ({ values, ranges }: IChartProps) => {
  const { mean, sd } = EXPLORE_INTERVALS_POPULATION;
  const reach = (4.2 * sd) / Math.sqrt(values.size);
  const x = xScale(mean - reach, mean + reach);
  const rows = Math.max(ranges.draws[1], 10);
  const gap = (BASE - TOP - 8) / rows;
  return (
    <>
      <Axis low={mean - reach} high={mean + reach} ticks={ticksOf(mean - reach, mean + reach)} />
      {intervalsRun(values).map((interval, index) => (
        <line
          key={index}
          x1={Math.max(LEFT, x(interval.low))}
          x2={Math.min(RIGHT, x(interval.high))}
          y1={BASE - 6 - index * gap}
          y2={BASE - 6 - index * gap}
          className={interval.isHit ? 'stroke-primary' : 'stroke-warning'}
          strokeWidth={Math.max(1.2, Math.min(4, gap * 0.6))}
          strokeDasharray={interval.isHit ? undefined : '4 2'}
        />
      ))}
      <line x1={x(mean)} x2={x(mean)} y1={TOP} y2={BASE} className="stroke-foreground" strokeWidth={1.5} />
      <Label x={x(mean) + 5} y={TOP + 4} anchor="start" className="fill-foreground">
        true mean
      </Label>
    </>
  );
};

/** One dot per reshuffle at the gap it gave, with the real gap marked on both sides of zero. */
export const ShuffleChart = ({ values, data }: IChartProps) => {
  const real = Math.abs(gapOf(data, values.split));
  const sorted = [...data].sort((a, b) => a - b);
  // No relabelling can beat putting the largest values in one group.
  const reach =
    Math.max(real, Math.abs(gapOf(sorted, values.split)), Math.abs(gapOf(sorted.reverse(), values.split))) * 1.08;
  const x = xScale(-reach, reach);
  const width = (2 * reach) / BINS;
  const stacks = new Map<number, number>();
  const dots = shuffledGaps(data, values.split, values.draws, values.seed).map((gap) => {
    const bin = Math.min(BINS - 1, Math.max(0, Math.floor((gap + reach) / width)));
    const level = stacks.get(bin) ?? 0;
    stacks.set(bin, level + 1);
    return { bin, level, isFar: Math.abs(gap) >= real - 1e-9 };
  });
  const rise = Math.min(7, (BASE - TOP - 24) / Math.max(1, ...stacks.values()));
  return (
    <>
      <Axis low={-reach} high={reach} ticks={ticksOf(-reach, reach)} />
      {dots.map((dot, index) => (
        <circle
          key={index}
          cx={x(-reach + (dot.bin + 0.5) * width)}
          cy={BASE - 4 - dot.level * rise}
          r={Math.min(3.5, rise / 2 + 0.5)}
          className={dot.isFar ? 'fill-warning stroke-foreground' : 'fill-primary'}
          strokeWidth={dot.isFar ? 0.8 : 0}
        />
      ))}
      {[-real, real].map((edge, index) => (
        <line
          key={index}
          x1={x(edge)}
          x2={x(edge)}
          y1={TOP + 8}
          y2={BASE}
          className="stroke-foreground"
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
      ))}
      <Label x={x(real) - 5} y={TOP + 6} anchor="end" className="fill-foreground">
        real gap
      </Label>
    </>
  );
};
