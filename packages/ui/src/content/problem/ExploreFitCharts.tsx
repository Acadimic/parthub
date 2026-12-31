import {
  bestLine,
  betaShape,
  binomialPmf,
  type IPoint,
  pointsOf,
  posteriorCounts,
  complexityData,
  polynomialFit,
} from '@repo/shared/utils';
import { type PointerEvent, useRef } from 'react';
import type { IExploreChartProps } from './ExploreChart';
import { Axis, BASE, HEIGHT, Label, LEFT, outline, RIGHT, ticksOf, tidy, TOP, WIDTH, xScale } from './ExploreParts';

type IChartProps = Omit<IExploreChartProps, 'chart'>;

const PEAK = BASE - TOP - 14;

/** How likely the data is for every coin from 0 to 1, with the learner's coin marked on the curve. */
export const LikelihoodChart = ({ values }: IChartProps) => {
  const x = xScale(0, 1);
  const best = values.k / values.n;
  const top = binomialPmf(values.n, Math.min(0.999, Math.max(0.001, best)), values.k);
  const height = (p: number) => BASE - (binomialPmf(values.n, p, values.k) / top) * PEAK;
  return (
    <>
      <Axis low={0} high={1} ticks={[0, 0.2, 0.4, 0.6, 0.8, 1]} />
      <path d={outline({ height, from: 0, to: 1, x })} fill="none" className="stroke-primary" strokeWidth={2} />
      <line
        x1={x(values.p)}
        x2={x(values.p)}
        y1={height(values.p)}
        y2={BASE}
        className="stroke-foreground"
        strokeWidth={2}
      />
      <circle
        cx={x(values.p)}
        cy={height(values.p)}
        r={6}
        className="fill-warning stroke-foreground"
        strokeWidth={1.5}
      />
      <Label x={LEFT} y={TOP - 8} anchor="start" className="fill-muted-foreground">
        chance of the data, for each coin
      </Label>
    </>
  );
};

/** The belief before the data (dashed) and after it (solid), each drawn to its own peak. */
export const PosteriorChart = ({ values }: IChartProps) => {
  const x = xScale(0, 1);
  const { heads, tails } = posteriorCounts(values);
  const before = betaShape(values.a, values.b);
  const after = betaShape(values.a + heads, values.b + tails);
  const curve = (shape: (p: number) => number) =>
    outline({ height: (p) => BASE - shape(p) * PEAK, from: 0.002, to: 0.998, x });
  return (
    <>
      <Axis low={0} high={1} ticks={[0, 0.2, 0.4, 0.6, 0.8, 1]} />
      <path d={curve(before)} fill="none" className="stroke-foreground" strokeWidth={1.5} strokeDasharray="5 4" />
      <path d={curve(after)} fill="none" className="stroke-primary" strokeWidth={2.5} />
      <Label x={LEFT} y={TOP - 8} anchor="start" className="fill-muted-foreground">
        dashed: before the data · solid: after
      </Label>
    </>
  );
};

interface IPlane {
  x: (value: number) => number;
  y: (value: number) => number;
  low: IPoint;
  high: IPoint;
}

/** A plot area that holds every point, with a little room around them. */
const planeOf = (points: IPoint[], xRange: [number, number], yRange: [number, number]): IPlane => {
  const xs = [...points.map((point) => point.x), ...xRange];
  const ys = [...points.map((point) => point.y), ...yRange];
  const padX = (Math.max(...xs) - Math.min(...xs)) * 0.06 || 1;
  const padY = (Math.max(...ys) - Math.min(...ys)) * 0.08 || 1;
  const low = { x: Math.min(...xs) - padX, y: Math.min(...ys) - padY };
  const high = { x: Math.max(...xs) + padX, y: Math.max(...ys) + padY };
  return {
    x: xScale(low.x, high.x),
    y: (value: number) => BASE - ((value - low.y) / (high.y - low.y)) * (BASE - TOP),
    low,
    high,
  };
};

interface IAxesProps {
  plane: IPlane;
}

const Axes = ({ plane }: IAxesProps) => (
  <>
    <Axis low={plane.low.x} high={plane.high.x} ticks={ticksOf(plane.low.x, plane.high.x)} />
    <line x1={LEFT} x2={LEFT} y1={TOP} y2={BASE} className="stroke-foreground" strokeWidth={1.5} />
    {ticksOf(plane.low.y, plane.high.y).map((tick) => (
      <text key={tick} x={LEFT + 5} y={plane.y(tick) + 4} fontSize={11} className="fill-muted-foreground">
        {tidy(tick)}
      </text>
    ))}
  </>
);

interface ILineProps {
  plane: IPlane;
  slope: number;
  intercept: number;
  className: string;
}

const Line = ({ plane, slope, intercept, className }: ILineProps) => (
  <line
    x1={plane.x(plane.low.x)}
    x2={plane.x(plane.high.x)}
    y1={plane.y(intercept + slope * plane.low.x)}
    y2={plane.y(intercept + slope * plane.high.x)}
    className={className}
    strokeWidth={2}
    clipPath="inset(0)"
  />
);

/** The learner's line through the points, with each point's miss drawn as a dashed drop to the line. */
export const FitChart = ({ values, data }: IChartProps) => {
  const points = pointsOf(data);
  const at = (point: IPoint) => values.intercept + values.slope * point.x;
  const ys = points.map((point) => point.y);
  const plane = planeOf(points, [points[0].x, points[0].x], [Math.min(...ys), Math.max(...ys)]);
  return (
    <svg x={0} y={0} width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
      <Axes plane={plane} />
      <svg
        x={LEFT}
        y={TOP}
        width={RIGHT - LEFT}
        height={BASE - TOP}
        viewBox={`${LEFT} ${TOP} ${RIGHT - LEFT} ${BASE - TOP}`}
      >
        <Line plane={plane} slope={values.slope} intercept={values.intercept} className="stroke-foreground" />
        {points.map((point, index) => (
          <line
            key={index}
            x1={plane.x(point.x)}
            x2={plane.x(point.x)}
            y1={plane.y(point.y)}
            y2={plane.y(at(point))}
            className="stroke-warning"
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        ))}
      </svg>
      {points.map((point, index) => (
        <circle key={index} cx={plane.x(point.x)} cy={plane.y(point.y)} r={5} className="fill-primary" />
      ))}
    </svg>
  );
};

/** The points with their best line, and one more point the learner drags or moves with the sliders. */
export const PointChart = ({ values, ranges, data, onMove }: IChartProps) => {
  const area = useRef<SVGRectElement>(null);
  const fixed = pointsOf(data);
  const moved = { x: values.x, y: values.y };
  const plane = planeOf(fixed, ranges.x, ranges.y);
  const line = bestLine([...fixed, moved]);
  const drag = (event: PointerEvent<SVGRectElement>) => {
    const box = area.current?.getBoundingClientRect();
    if (!box || !(event.buttons & 1)) return;
    const across = (event.clientX - box.left) / box.width;
    const up = 1 - (event.clientY - box.top) / box.height;
    onMove({
      x: plane.low.x + across * (plane.high.x - plane.low.x),
      y: plane.low.y + up * (plane.high.y - plane.low.y),
    });
  };
  return (
    <>
      <Axes plane={plane} />
      <svg
        x={LEFT}
        y={TOP}
        width={RIGHT - LEFT}
        height={BASE - TOP}
        viewBox={`${LEFT} ${TOP} ${RIGHT - LEFT} ${BASE - TOP}`}
      >
        <Line plane={plane} slope={line.slope} intercept={line.intercept} className="stroke-foreground" />
      </svg>
      {fixed.map((point, index) => (
        <circle key={index} cx={plane.x(point.x)} cy={plane.y(point.y)} r={5} className="fill-primary" />
      ))}
      <circle
        cx={plane.x(moved.x)}
        cy={plane.y(moved.y)}
        r={8}
        className="fill-warning stroke-foreground"
        strokeWidth={1.5}
      />
      {/* Over everything, so a drag that starts anywhere on the plot moves the point. */}
      <rect
        ref={area}
        x={LEFT}
        y={TOP}
        width={RIGHT - LEFT}
        height={BASE - TOP}
        fill="transparent"
        className="cursor-grab touch-none"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag(event);
        }}
        onPointerMove={drag}
      />
    </>
  );
};

/** Training points (filled), test points (open) and the fitted curve, cut off where it leaves the plot. */
export const ComplexityChart = ({ values }: IChartProps) => {
  const { train, test } = complexityData(values.seed);
  const predict = polynomialFit(train, values.degree);
  const plane = planeOf([...train, ...test], [-1, 1], [-1.6, 1.6]);
  return (
    <>
      <line x1={LEFT} x2={RIGHT} y1={BASE} y2={BASE} className="stroke-foreground" strokeWidth={1.5} />
      <svg
        x={LEFT}
        y={TOP}
        width={RIGHT - LEFT}
        height={BASE - TOP}
        viewBox={`${LEFT} ${TOP} ${RIGHT - LEFT} ${BASE - TOP}`}
      >
        <path
          d={outline({ height: (x) => plane.y(predict(x)), from: -1, to: 1, x: plane.x })}
          fill="none"
          className="stroke-foreground"
          strokeWidth={2}
        />
      </svg>
      {test.map((point, index) => (
        <circle
          key={index}
          cx={plane.x(point.x)}
          cy={plane.y(point.y)}
          r={4.5}
          className="fill-background stroke-warning"
          strokeWidth={2}
        />
      ))}
      {train.map((point, index) => (
        <circle key={index} cx={plane.x(point.x)} cy={plane.y(point.y)} r={4.5} className="fill-primary" />
      ))}
      <Label x={LEFT} y={TOP - 8} anchor="start" className="fill-muted-foreground">
        filled: training points · open: test points
      </Label>
    </>
  );
};
