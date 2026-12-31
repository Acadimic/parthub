import type { IExploreSlider, IProblemExplore } from '@repo/shared/interfaces';
import {
  EXPLORE_DRAWS,
  exploreReadouts,
  exploreStartOf,
  exploreValuesOf,
  type ExploreValues,
  formatProblemNumber,
} from '@repo/shared/utils';
import { useState } from 'react';
import { Button } from '../../core/Button';
import { Slider } from '../../core/Slider';
import { ExploreChart, type ExploreRanges } from './ExploreChart';

interface IExploreAnswerProps {
  problem: IProblemExplore;
  /** The first slider's position as the answer; `''` until the learner has moved it. */
  value: string;
  isLocked: boolean;
  onChange: (value: string) => void;
}

interface IControlProps {
  slider: IExploreSlider;
  value: number;
  isLocked: boolean;
  onChange: (value: number) => void;
}

/** A slider, or for a run of random draws a button that draws `step` more and one that starts again. */
const Control = ({ slider, value, isLocked, onChange }: IControlProps) => {
  if (slider.name !== EXPLORE_DRAWS) {
    return (
      <Slider
        label={slider.label}
        value={value}
        min={slider.from}
        max={slider.to}
        step={slider.step}
        isDisabled={isLocked}
        formatValue={formatProblemNumber}
        onChange={onChange}
      />
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        text={slider.label}
        disabled={isLocked || value >= slider.to}
        onClick={() => onChange(Math.min(slider.to, value + slider.step))}
      />
      <Button
        text="Start again"
        isSecondary
        disabled={isLocked || value <= slider.from}
        onClick={() => onChange(slider.from)}
      />
    </div>
  );
};

/**
 * A chart with one or two sliders under it and the chart's numbers read out live. Where the first
 * slider is left is the answer; a second slider is only there to explore with.
 */
export const ExploreAnswer = ({ problem, value, isLocked, onChange }: IExploreAnswerProps) => {
  const [marked, ...free] = problem.sliders;
  const [others, setOthers] = useState<ExploreValues>(() => exploreStartOf(problem));
  const positions: ExploreValues = { ...others, [marked.name]: value === '' ? marked.start : Number(value) };
  const values = exploreValuesOf(problem, positions);
  const ranges: ExploreRanges = {
    ...Object.fromEntries(Object.entries(values).map(([name, fixed]) => [name, [fixed, fixed]])),
    ...Object.fromEntries(problem.sliders.map((slider) => [slider.name, [slider.from, slider.to]])),
  };
  const data = problem.data ?? [];
  // A drag on the chart lands on the nearest stop of each slider it names, like the slider itself.
  const move = (next: ExploreValues) => {
    if (isLocked) return;
    problem.sliders.forEach((slider) => {
      if (!(slider.name in next)) return;
      const stop = slider.from + Math.round((next[slider.name] - slider.from) / slider.step) * slider.step;
      const value = Math.min(slider.to, Math.max(slider.from, Number(stop.toPrecision(10))));
      if (slider === marked) onChange(formatProblemNumber(value));
      else setOthers((current) => ({ ...current, [slider.name]: value }));
    });
  };
  return (
    <div>
      <ExploreChart chart={problem.chart} values={values} ranges={ranges} data={data} onMove={move} />
      <dl className="my-3 flex flex-wrap gap-2" aria-live="polite">
        {exploreReadouts(problem.chart, values, data).map((readout) => (
          <div key={readout.key} className="border border-border bg-muted/40 px-3 py-1.5">
            <dt className="text-xs text-muted-foreground">{readout.label}</dt>
            <dd className="m-0 text-lg font-semibold tabular-nums">{readout.text}</dd>
          </div>
        ))}
      </dl>
      <div className="flex max-w-xl flex-col gap-4 print:hidden">
        <Control
          slider={marked}
          value={positions[marked.name]}
          isLocked={isLocked}
          onChange={(next) => onChange(formatProblemNumber(next))}
        />
        {free.map((slider) => (
          <Control
            key={slider.name}
            slider={slider}
            value={positions[slider.name]}
            isLocked={isLocked}
            onChange={(next) => setOthers((current) => ({ ...current, [slider.name]: next }))}
          />
        ))}
      </div>
    </div>
  );
};
