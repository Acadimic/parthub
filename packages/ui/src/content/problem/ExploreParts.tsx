import type { ReactNode } from 'react';

export const WIDTH = 400;
export const HEIGHT = 220;
export const LEFT = 16;
export const RIGHT = 384;
export const TOP = 26;
export const BASE = 184;
export const STEPS = 96;

export const xScale = (low: number, high: number) => (value: number) =>
  LEFT + ((value - low) / (high - low)) * (RIGHT - LEFT);

export const tidy = (value: number): string => String(Number(value.toPrecision(6)));

/** About five round tick values between `low` and `high`. */
export const ticksOf = (low: number, high: number): number[] => {
  const raw = (high - low) / 5;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let value = Math.ceil(low / step - 1e-9) * step; value <= high + step * 1e-9; value += step) {
    ticks.push(Number(value.toPrecision(10)));
  }
  return ticks;
};

export interface IAxisProps {
  low: number;
  high: number;
  ticks: number[];
}

export const Axis = ({ low, high, ticks }: IAxisProps) => {
  const x = xScale(low, high);
  return (
    <g>
      <line x1={LEFT} x2={RIGHT} y1={BASE} y2={BASE} className="stroke-foreground" strokeWidth={1.5} />
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={x(tick)} x2={x(tick)} y1={BASE} y2={BASE + 4} className="stroke-foreground" strokeWidth={1} />
          <text x={x(tick)} y={BASE + 17} textAnchor="middle" fontSize={11} className="fill-muted-foreground">
            {tidy(tick)}
          </text>
        </g>
      ))}
    </g>
  );
};

export interface ILabelProps {
  x: number;
  y: number;
  children: ReactNode;
  anchor: 'start' | 'middle' | 'end';
  className: string;
}

/** Text on the chart with the page colour behind its letters, so it reads across a curve. */
export const Label = ({ x, y, children, anchor, className }: ILabelProps) => (
  <text
    x={x}
    y={y}
    textAnchor={anchor}
    fontSize={11.5}
    fontWeight={700}
    paintOrder="stroke"
    strokeWidth={3}
    strokeLinejoin="round"
    className={`stroke-background ${className}`}
  >
    {children}
  </text>
);

export interface ICurve {
  height: (value: number) => number;
  from: number;
  to: number;
  x: (value: number) => number;
}

export const outline = ({ height, from, to, x }: ICurve): string =>
  Array.from({ length: STEPS + 1 }, (_unused, index) => from + ((to - from) * index) / STEPS)
    .map((value, index) => `${index ? 'L' : 'M'}${x(value).toFixed(1)} ${height(value).toFixed(1)}`)
    .join(' ');

/** The area under `height(x)` from `from` to `to`, closed down to the axis. */
export const area = (shape: ICurve): string =>
  `M${shape.x(shape.from).toFixed(1)} ${BASE} ${outline(shape).replace('M', 'L')} L${shape.x(shape.to).toFixed(1)} ${BASE} Z`;
