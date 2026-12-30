import type { IProblemNumberLine } from '@repo/shared/interfaces';
import { formatProblemNumber } from '@repo/shared/utils';
import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import { cn } from '../../lib/cn';

interface INumberLineAnswerProps {
  problem: IProblemNumberLine;
  value: string;
  isLocked: boolean;
  onChange: (value: string) => void;
}

const WIDTH = 1000;
const MARGIN = 40;
const AXIS_Y = 50;

/** More labels than this crowd a phone; then every other tick is labelled. */
const MAX_LABELS = 12;

/** A question put in fractions (`\frac{3}{4}`, `3/4`): its line must not answer in decimals. */
const FRACTION_PROMPT = /\\d?frac|\d\s*\/\s*\d/;

/** A point on a fraction line for a screen reader: `3/4`, in the line's own jumps. */
const asJumps = (value: number, jump: number): string => {
  const whole = Math.floor(value + 1e-9);
  const top = Math.round((value - whole) / jump);
  const bottom = Math.round(1 / jump);
  if (!top || Math.abs(bottom * jump - 1) > 1e-6) return formatProblemNumber(value);
  return whole ? `${whole} and ${top}/${bottom}` : `${top}/${bottom}`;
};

/**
 * A number line to place a point on: tap or drag, then the arrow keys to nudge. The point snaps to
 * `snap` (the tick spacing when absent), and its value is the answer.
 */
export const NumberLineAnswer = ({ problem, value, isLocked, onChange }: INumberLineAnswerProps) => {
  const { from, to, step } = problem;
  const snap = problem.snap ?? step;
  const svg = useRef<SVGSVGElement>(null);
  const isDragging = useRef(false);
  const placed = value === '' ? null : Number(value);
  // On a fraction line only the whole numbers are named: 0.1666666667 is not how a sixth reads,
  // and naming every tick as a fraction would answer the question.
  const isFractionLine = FRACTION_PROMPT.test(problem.prompt);
  const nameOf = (n: number) => (isFractionLine ? asJumps(n, snap) : formatProblemNumber(n));

  const xOf = (n: number) => MARGIN + ((n - from) / (to - from)) * (WIDTH - 2 * MARGIN);
  const clampSnap = (n: number) => {
    const snapped = from + Math.round((n - from) / snap) * snap;
    return Math.min(to, Math.max(from, Number(snapped.toPrecision(10))));
  };

  const place = (event: PointerEvent<SVGSVGElement>) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box || isLocked) return;
    const x = ((event.clientX - box.left) / box.width) * WIDTH;
    onChange(formatProblemNumber(clampSnap(from + ((x - MARGIN) / (WIDTH - 2 * MARGIN)) * (to - from))));
  };

  const nudge = (event: KeyboardEvent<SVGSVGElement>) => {
    if (isLocked) return;
    const targets: Record<string, number> = {
      ArrowRight: (placed ?? from) + snap,
      ArrowUp: (placed ?? from) + snap,
      ArrowLeft: (placed ?? from) - snap,
      ArrowDown: (placed ?? from) - snap,
      Home: from,
      End: to,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    onChange(formatProblemNumber(clampSnap(target)));
  };

  const ticks = Array.from({ length: Math.round((to - from) / step) + 1 }, (_unused, index) =>
    Number((from + index * step).toPrecision(10)),
  );
  const labelEvery = ticks.length > MAX_LABELS ? 2 : 1;

  return (
    <div>
      <svg
        ref={svg}
        viewBox={`0 0 ${WIDTH} 100`}
        role="slider"
        tabIndex={isLocked ? -1 : 0}
        aria-label="Place the point on the number line"
        aria-valuemin={from}
        aria-valuemax={to}
        aria-valuenow={placed ?? from}
        aria-valuetext={placed === null ? 'No point placed yet' : nameOf(placed)}
        onPointerDown={(event) => {
          isDragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          place(event);
        }}
        onPointerMove={(event) => isDragging.current && place(event)}
        onPointerUp={() => {
          isDragging.current = false;
        }}
        onKeyDown={nudge}
        className={cn(
          'w-full touch-pan-y select-none text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          isLocked ? 'cursor-default' : 'cursor-pointer',
        )}
      >
        <line x1={MARGIN} x2={WIDTH - MARGIN} y1={AXIS_Y} y2={AXIS_Y} stroke="currentColor" strokeWidth={3} />
        {ticks.map((tick, index) => (
          <g key={tick}>
            <line
              x1={xOf(tick)}
              x2={xOf(tick)}
              y1={AXIS_Y - 12}
              y2={AXIS_Y + 12}
              stroke="currentColor"
              strokeWidth={2}
            />
            {(isFractionLine ? Number.isInteger(tick) : index % labelEvery === 0) ? (
              <text x={xOf(tick)} y={AXIS_Y + 40} textAnchor="middle" fontSize={26} fill="currentColor">
                {formatProblemNumber(tick)}
              </text>
            ) : null}
          </g>
        ))}
        {placed !== null ? (
          <g className="text-primary">
            <circle cx={xOf(placed)} cy={AXIS_Y} r={16} fill="currentColor" />
            {isFractionLine ? null : (
              <text
                x={xOf(placed)}
                y={AXIS_Y - 24}
                textAnchor="middle"
                fontSize={26}
                fontWeight={700}
                fill="currentColor"
              >
                {formatProblemNumber(placed)}
              </text>
            )}
          </g>
        ) : null}
      </svg>
      <p className="m-0 text-xs text-muted-foreground">
        {placed === null ? 'Tap the line to place the point.' : 'Drag the point, or use the arrow keys.'}
      </p>
    </div>
  );
};
