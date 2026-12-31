/**
 * A problem block: one question a reader answers by doing something, written as the JSON of a
 * ```` ```problem ```` fence. See `.claude/plans/LEARN_BY_DOING.md` §4.
 *
 * Optional fields are optional in the format itself; `parseProblem` checks every field and the
 * renderer applies the defaults.
 */

export type ProblemKind = 'input' | 'numberline' | 'explore';

/** A whole-number range a parameter is drawn from, so "New numbers" gives a fresh problem. */
export type ProblemParamRange = [number, number];

/** What one particular wrong answer shows about the learner's thinking. */
export interface IProblemMistake {
  /** The wrong answer, as an expression over the parameters (`a+b`) or a literal. */
  answer: string;
  why: string;
}

interface IProblemBase {
  kind: ProblemKind;
  /** Markdown inline text; `{a}` is the parameter's drawn value, `$…$` an equation. */
  prompt: string;
  /** The skill it practises, `topic.skill`; what mastery is counted against. */
  skill?: string;
  /** Parameters by name (single letters), each drawn from its range. */
  params?: Record<string, ProblemParamRange>;
  /** Offered before an answer; costs nothing but is recorded. */
  hint?: string;
  /** Shown once the problem is answered, right or wrong. */
  why?: string;
  mistakes?: IProblemMistake[];
}

/** A typed answer: a number, checked against an expression over the parameters, or accepted words. */
export interface IProblemInput extends IProblemBase {
  kind: 'input';
  /** An arithmetic expression over the parameters (`a*b`, `3/4`), or words when `accept` is used. */
  answer: string;
  /** Text answers accepted as they are, case and spacing ignored: `["paris"]`. */
  accept?: string[];
  /** How far a number may be off and still count; 0 when absent. */
  tolerance?: number;
  /** Shown after the box: `cm`, `kg`. */
  unit?: string;
}

/** Place a point on a number line from `from` to `to`, ticks every `step`. */
export interface IProblemNumberLine extends IProblemBase {
  kind: 'numberline';
  from: number;
  to: number;
  step: number;
  /** Where the point snaps; `step` when absent, so `1/4` lines can snap to quarters. */
  snap?: number;
  answer: string;
  tolerance?: number;
}

/** The charts an `explore` problem can show; each names its own settings (`EXPLORE_SETTINGS`). */
export type ExploreChart =
  | 'outlier'
  | 'normal'
  | 'binomial'
  | 'bayes'
  | 'sampling'
  | 'threshold'
  | 'flips'
  | 'means'
  | 'intervals'
  | 'likelihood'
  | 'posterior'
  | 'fit'
  | 'point'
  | 'shuffle'
  | 'complexity';

/** One slider under the chart: it moves the chart setting called `name`. */
export interface IExploreSlider {
  name: string;
  label: string;
  from: number;
  to: number;
  step: number;
  /** Where the thumb starts; never already a right answer. */
  start: number;
}

/**
 * A chart the learner changes by dragging: the question is answered by where the first slider is
 * left, so `answer` is that slider's right value and `tolerance` widens it into a range.
 */
export interface IProblemExplore extends IProblemBase {
  kind: 'explore';
  chart: ExploreChart;
  /** One or two sliders; only the first is marked, a second is there to explore with. */
  sliders: IExploreSlider[];
  /** Chart settings that stay put; any setting left out takes the chart's default. */
  fixed?: Record<string, number>;
  /** The values the chart is drawn over, for a chart that needs them (see `EXPLORE_DATA`). */
  data?: number[];
  answer: string;
  tolerance?: number;
}

export type IProblem = IProblemInput | IProblemNumberLine | IProblemExplore;
