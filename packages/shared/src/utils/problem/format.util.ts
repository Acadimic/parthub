import type { IProblem, IRichTextNode } from '../../interfaces';
import { compileExpression } from '../graph/expression.util';
import { EXPLORE_CHARTS, EXPLORE_DATA, EXPLORE_SETTINGS, exploreStopNear } from './explore.util';

/** The rich-text node a problem block is stored in; its `spec` attribute holds the problem's JSON. */
export const PROBLEM_NODE = 'problem';

export const PROBLEM_KINDS = ['input', 'numberline', 'explore'] as const;

export const PROBLEM_KIND_LABELS: Record<(typeof PROBLEM_KINDS)[number], string> = {
  input: 'Type the answer',
  numberline: 'Number line',
  explore: 'Chart with sliders',
};

export const PROBLEM_LIMITS = {
  bytes: 8_000,
  text: 600,
  params: 4,
  /** A parameter's range stays small enough to keep the arithmetic in the learner's head. */
  paramSpan: 10_000,
  mistakes: 6,
  accept: 12,
  /** A number line with more ticks than this cannot be read on a phone. */
  ticks: 40,
  sliders: 2,
  /** Stops on one slider; more and a thumb cannot be set by hand on a phone. */
  sliderStops: 200,
  data: 40,
} as const;

export type ProblemParseResult = { isValid: true; problem: IProblem } | { isValid: false; errors: string[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown, max: number = PROBLEM_LIMITS.text): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const PARAM_NAME = /^[a-z]$/;

/** The parameter names a spec declares; an expression may read these and nothing else. */
const paramNamesOf = (raw: Record<string, unknown>): string[] => (isRecord(raw.params) ? Object.keys(raw.params) : []);

/** An expression over the parameters, or null when it does not compile. */
const compile = (source: string, names: string[]) => {
  const compiled = compileExpression(source, names);
  return compiled.isValid ? compiled : null;
};

const checkParams = (errors: string[], params: unknown) => {
  if (params === undefined) return;
  if (!isRecord(params)) {
    errors.push('params: must be an object of name → [low, high].');
    return;
  }
  const entries = Object.entries(params);
  if (entries.length > PROBLEM_LIMITS.params) errors.push(`params: at most ${PROBLEM_LIMITS.params}.`);
  entries.forEach(([name, range]) => {
    if (!PARAM_NAME.test(name)) errors.push(`params.${name}: a parameter is one lower-case letter.`);
    const isRange =
      Array.isArray(range) &&
      range.length === 2 &&
      range.every((end) => Number.isInteger(end)) &&
      range[0] < range[1] &&
      range[1] - range[0] <= PROBLEM_LIMITS.paramSpan;
    if (!isRange) errors.push(`params.${name}: must be [low, high], whole numbers, low below high.`);
  });
};

const checkMistakes = (errors: string[], mistakes: unknown) => {
  if (mistakes === undefined) return;
  if (!Array.isArray(mistakes) || mistakes.length > PROBLEM_LIMITS.mistakes) {
    errors.push(`mistakes: must be a list of at most ${PROBLEM_LIMITS.mistakes}.`);
    return;
  }
  mistakes.forEach((mistake, index) => {
    if (!isRecord(mistake) || !isText(mistake.answer, 200) || !isText(mistake.why)) {
      errors.push(`mistakes[${index}]: needs "answer" and "why".`);
      return;
    }
    if (/[{}]/.test(mistake.answer)) errors.push(`mistakes[${index}].answer: write the expression, not {braces}.`);
  });
};

const checkShared = (errors: string[], raw: Record<string, unknown>) => {
  if (!isText(raw.prompt)) errors.push(`prompt: is needed, at most ${PROBLEM_LIMITS.text} characters.`);
  if (raw.skill !== undefined && !(isText(raw.skill, 80) && /^[\w.-]+$/.test(raw.skill))) {
    errors.push('skill: letters, digits, dots and dashes, such as fractions.compare.');
  }
  (['hint', 'why'] as const).forEach((key) => {
    if (raw[key] !== undefined && !isText(raw[key])) errors.push(`${key}: must be a non-empty string.`);
  });
  if (raw.tolerance !== undefined && !(isFiniteNumber(raw.tolerance) && raw.tolerance >= 0)) {
    errors.push('tolerance: must be a number of 0 or more.');
  }
  checkParams(errors, raw.params);
  checkMistakes(errors, raw.mistakes);
};

const checkInput = (errors: string[], raw: Record<string, unknown>) => {
  const names = paramNamesOf(raw);
  if (!isText(raw.answer, 200)) {
    errors.push('answer: is needed.');
    return;
  }
  const accept = raw.accept;
  if (accept !== undefined) {
    const isList =
      Array.isArray(accept) &&
      accept.length > 0 &&
      accept.length <= PROBLEM_LIMITS.accept &&
      accept.every((entry) => isText(entry, 200));
    if (!isList) errors.push(`accept: must be a list of 1 to ${PROBLEM_LIMITS.accept} answers.`);
  }
  // Words are only accepted when the author says so; a typo in a formula must not turn into words.
  if (!compile(raw.answer, names) && accept === undefined) {
    errors.push(
      `answer: "${raw.answer}" is not arithmetic over ${names.join(', ') || 'numbers'}; for words, add "accept".`,
    );
  }
  if (raw.unit !== undefined && !isText(raw.unit, 20)) errors.push('unit: must be a short string.');
};

/** The line's ticks: `from` below `to`, and `step` dividing the span evenly into few enough jumps. */
const checkTicks = (errors: string[], from: unknown, to: unknown, step: unknown) => {
  if (!isFiniteNumber(from) || !isFiniteNumber(to) || from >= to) {
    errors.push('from, to: numbers, from below to.');
    return;
  }
  if (!isFiniteNumber(step) || step <= 0) {
    errors.push('step: must be a number above 0.');
    return;
  }
  const jumps = (to - from) / step;
  if (jumps > PROBLEM_LIMITS.ticks) {
    errors.push(`step: gives more than ${PROBLEM_LIMITS.ticks} ticks; use a bigger step.`);
  }
  if (Math.abs(jumps - Math.round(jumps)) > 1e-9) errors.push('step: must divide the line from "from" to "to" evenly.');
};

const checkNumberLine = (errors: string[], raw: Record<string, unknown>) => {
  checkTicks(errors, raw.from, raw.to, raw.step);
  if (raw.snap !== undefined && !(isFiniteNumber(raw.snap) && raw.snap > 0)) {
    errors.push('snap: must be a number above 0.');
  }
  if (!isText(raw.answer, 200) || !compile(raw.answer, paramNamesOf(raw))) {
    errors.push('answer: is needed, as a number or arithmetic over the parameters.');
  }
};

type ExploreSettings = (typeof EXPLORE_SETTINGS)[keyof typeof EXPLORE_SETTINGS];

const isOnStep = (value: number, from: number, step: number): boolean => {
  const jumps = (value - from) / step;
  return Math.abs(jumps - Math.round(jumps)) < 1e-9;
};

interface ISliderRange {
  from: number;
  to: number;
  step: number;
  start: number;
}

/** The four numbers of a slider, or null when one is missing or they do not make a range. */
const sliderRangeOf = (slider: Record<string, unknown>): ISliderRange | null => {
  const { from, to, step, start } = slider;
  if (!isFiniteNumber(from) || !isFiniteNumber(to) || !isFiniteNumber(step) || !isFiniteNumber(start)) return null;
  return from < to && step > 0 ? { from, to, step, start } : null;
};

/** A setting by name; a name the chart does not have is not found on the prototype either. */
const settingOf = (settings: ExploreSettings, name: string) =>
  Object.prototype.hasOwnProperty.call(settings, name) ? settings[name] : undefined;

/** One slider: a setting the chart has, a range inside that setting's limits, and a start on a stop. */
const checkSlider = (errors: string[], slider: unknown, path: string, settings: ExploreSettings) => {
  if (!isRecord(slider) || !isText(slider.name, 20) || !isText(slider.label, 60)) {
    errors.push(`${path}: needs "name" and "label".`);
    return;
  }
  const limits = settingOf(settings, slider.name);
  if (!limits) {
    errors.push(`${path}.name: this chart has ${Object.keys(settings).join(', ')}.`);
    return;
  }
  const range = sliderRangeOf(slider);
  if (!range) {
    errors.push(`${path}: needs numbers "from" below "to", "step" above 0, and "start".`);
    return;
  }
  const { from, to, step, start } = range;
  const faults: [boolean, string][] = [
    [from < limits.min || to > limits.max, `"${slider.name}" runs from ${limits.min} to ${limits.max}.`],
    [limits.isWhole && ![from, step].every(Number.isInteger), `"${slider.name}" moves in whole numbers.`],
    [(to - from) / step > PROBLEM_LIMITS.sliderStops, `at most ${PROBLEM_LIMITS.sliderStops} stops.`],
    [!isOnStep(to, from, step), '"step" must divide the range evenly.'],
    [start < from || start > to || !isOnStep(start, from, step), '"start" must be a stop between "from" and "to".'],
  ];
  faults.filter(([isWrong]) => isWrong).forEach(([, message]) => errors.push(`${path}: ${message}`));
};

const checkFixed = (errors: string[], fixed: unknown, settings: ExploreSettings, moved: string[]) => {
  if (fixed === undefined) return;
  if (!isRecord(fixed)) {
    errors.push('fixed: must be an object of setting → number.');
    return;
  }
  Object.entries(fixed).forEach(([name, value]) => {
    const limits = settingOf(settings, name);
    if (!limits) errors.push(`fixed.${name}: this chart has ${Object.keys(settings).join(', ')}.`);
    else if (moved.includes(name)) errors.push(`fixed.${name}: a slider already moves it.`);
    else if (
      !isFiniteNumber(value) ||
      value < limits.min ||
      value > limits.max ||
      (limits.isWhole && !Number.isInteger(value))
    ) {
      errors.push(`fixed.${name}: a ${limits.isWhole ? 'whole ' : ''}number from ${limits.min} to ${limits.max}.`);
    }
  });
};

/** The marked slider's right value: on the slider, and not where its thumb already starts. */
const checkExploreAnswer = (errors: string[], raw: Record<string, unknown>, first: unknown) => {
  const target = isText(raw.answer, 40) ? compile(raw.answer, [])?.evaluate({}) : undefined;
  if (target === undefined || !Number.isFinite(target)) {
    errors.push("answer: is needed, as the first slider's right value.");
    return;
  }
  const range = isRecord(first) ? sliderRangeOf(first) : null;
  if (!range) return;
  const tolerance = isFiniteNumber(raw.tolerance) ? raw.tolerance : 0;
  if (target < range.from || target > range.to) errors.push('answer: must lie on the first slider.');
  else if (exploreStopNear(range, target, tolerance) === null) {
    errors.push('answer: no stop of the first slider is within "tolerance" of it.');
  }
  if (Math.abs(range.start - target) <= tolerance + 1e-9) {
    errors.push('sliders[0].start: is already a right answer; start somewhere else.');
  }
};

const checkExploreData = (chart: keyof typeof EXPLORE_SETTINGS, data: unknown): string[] => {
  const reads = EXPLORE_DATA[chart];
  if (!reads) return data === undefined ? [] : ['data: this chart does not read it.'];
  const isData =
    Array.isArray(data) &&
    data.every(isFiniteNumber) &&
    (!reads.isPairs || data.length % 2 === 0) &&
    data.length >= reads.min &&
    data.length <= reads.max;
  if (isData && chart === 'shuffle' && new Set(data).size === 1) return ['data: the values must not all be equal.'];
  return isData
    ? []
    : [`data: this chart needs ${reads.min} to ${reads.max} numbers${reads.isPairs ? ', as x, y pairs' : ''}.`];
};

/** Settings that limit each other: a count of successes within its trials, a split inside the data. */
const checkExploreTogether = (errors: string[], raw: Record<string, unknown>, settings: ExploreSettings) => {
  const list = (Array.isArray(raw.sliders) ? raw.sliders : []).filter(isRecord);
  const sliders = list.map(sliderRangeOf);
  const names = list.map((slider) => String(slider.name));
  const fixed = isRecord(raw.fixed) ? raw.fixed : {};
  const edgeOf = (name: string, edge: 'from' | 'to'): number => {
    const slider = sliders[names.indexOf(name)];
    if (slider) return slider[edge];
    return isFiniteNumber(fixed[name]) ? fixed[name] : settings[name].default;
  };
  const has = (name: string) => settingOf(settings, name) !== undefined;
  if (has('k') && has('n') && edgeOf('k', 'to') > edgeOf('n', 'from')) errors.push('k: cannot go above "n".');
  if (has('split') && Array.isArray(raw.data) && edgeOf('split', 'to') > raw.data.length - 1) {
    errors.push('split: must leave at least one value in the second group.');
  }
};

const checkExplore = (errors: string[], raw: Record<string, unknown>) => {
  if (raw.params !== undefined) errors.push('params: an explore problem has sliders instead.');
  const chart = (EXPLORE_CHARTS as readonly string[]).includes(String(raw.chart))
    ? (raw.chart as keyof typeof EXPLORE_SETTINGS)
    : null;
  if (!chart) {
    errors.push(`chart: must be one of ${EXPLORE_CHARTS.join(', ')}.`);
    return;
  }
  const settings = EXPLORE_SETTINGS[chart];
  const sliders = raw.sliders;
  if (!Array.isArray(sliders) || !sliders.length || sliders.length > PROBLEM_LIMITS.sliders) {
    errors.push(`sliders: a list of 1 to ${PROBLEM_LIMITS.sliders}.`);
    return;
  }
  sliders.forEach((slider, index) => checkSlider(errors, slider, `sliders[${index}]`, settings));
  const moved = sliders.map((slider) => (isRecord(slider) ? String(slider.name) : ''));
  if (new Set(moved).size !== moved.length) errors.push('sliders: each moves a different setting.');
  checkFixed(errors, raw.fixed, settings, moved);
  errors.push(...checkExploreData(chart, raw.data));
  if (!errors.length) checkExploreTogether(errors, raw, settings);
  checkExploreAnswer(errors, raw, sliders[0]);
};

const KIND_CHECKS: Record<(typeof PROBLEM_KINDS)[number], (errors: string[], raw: Record<string, unknown>) => void> = {
  input: checkInput,
  numberline: checkNumberLine,
  explore: checkExplore,
};

/** Checks one problem spec, a JSON string or a parsed value, reporting every fault with its path. */
export const parseProblem = (input: string | unknown): ProblemParseResult => {
  let raw: unknown = input;
  if (typeof input === 'string') {
    if (input.length > PROBLEM_LIMITS.bytes) return { isValid: false, errors: ['problem: is too long.'] };
    try {
      raw = JSON.parse(input);
    } catch (error) {
      return {
        isValid: false,
        errors: [`problem: not valid JSON (${error instanceof Error ? error.message : 'parse error'}).`],
      };
    }
  }
  if (!isRecord(raw)) return { isValid: false, errors: ['problem: must be one JSON object.'] };
  const errors: string[] = [];
  if (typeof raw.kind !== 'string' || !(PROBLEM_KINDS as readonly string[]).includes(raw.kind)) {
    errors.push(`kind: must be one of ${PROBLEM_KINDS.join(', ')}.`);
  } else {
    KIND_CHECKS[raw.kind as (typeof PROBLEM_KINDS)[number]](errors, raw);
  }
  checkShared(errors, raw);
  return errors.length ? { isValid: false, errors } : { isValid: true, problem: raw as unknown as IProblem };
};

/** The problem block a ```` ```problem ```` fence becomes, or null; a broken one stays code. */
export const problemFenceNode = (language: string, body: string): IRichTextNode | null => {
  if (language !== PROBLEM_NODE) return null;
  const parsed = parseProblem(body);
  return parsed.isValid ? { type: PROBLEM_NODE, attrs: { spec: JSON.stringify(parsed.problem) } } : null;
};

/** What the problem reads as in plain text: its prompt, for search and the "is it empty" check. */
export const problemTextOf = (spec: unknown): string => {
  try {
    const raw: unknown = typeof spec === 'string' ? JSON.parse(spec) : null;
    return isRecord(raw) && typeof raw.prompt === 'string' ? raw.prompt : 'Problem';
  } catch {
    return 'Problem';
  }
};

export type ProblemValues = Record<string, number>;

/** One value per parameter, each a whole number in its range. */
export const drawProblemValues = (problem: IProblem, random: () => number = Math.random): ProblemValues =>
  Object.fromEntries(
    Object.entries(problem.params ?? {}).map(([name, [low, high]]) => [
      name,
      low + Math.floor(random() * (high - low + 1)),
    ]),
  );

/** The first values shown: each parameter mid-range, so print and the first look never differ. */
export const firstProblemValues = (problem: IProblem): ProblemValues =>
  Object.fromEntries(
    Object.entries(problem.params ?? {}).map(([name, [low, high]]) => [name, Math.round((low + high) / 2)]),
  );

/** `{a}` in a text replaced by the parameter's value. */
export const fillProblemText = (text: string, values: ProblemValues): string =>
  text.replace(/\{([a-z])\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));

/** An expression's value for these parameters, or null when it is words or does not compute. */
export const evaluateProblemExpression = (source: string, values: ProblemValues): number | null => {
  const compiled = compile(source.trim(), Object.keys(values));
  if (!compiled) return null;
  const value = compiled.evaluate(values);
  return Number.isFinite(value) ? value : null;
};

/** Words compared the way a person would: case, spacing and a trailing full stop ignored. */
const normaliseWords = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!]$/, '');

/** A number written as `3/4`, `-2.5` or `1,000`, as the learner typed it; null when it is not one. */
/** A plain number or one fraction, as a learner writes an answer: never a sum to be worked out. */
const NUMBER_ANSWER = /^-?\d+(\.\d+)?(\s*\/\s*\d+)?$/;

const numberFromResponse = (response: string): number | null => {
  const text = response.trim().replace(/(\d),(?=\d{3}\b)/g, '$1');
  return NUMBER_ANSWER.test(text) ? evaluateProblemExpression(text, {}) : null;
};

export const formatProblemNumber = (value: number): string => String(Number(value.toPrecision(10)));

/** The largest bottom number a right answer is shown over; past it, a decimal reads better. */
const MAX_SHOWN_DENOMINATOR = 100;

/**
 * The right answer as the learner should see it: an answer written as a division (`(a+b)/8`)
 * shows as a fraction in its simplest form, 5/8, not 0.625; anything else as a number.
 */
const formatExpected = (answer: string, value: number): string => {
  if (!answer.includes('/') || Number.isInteger(value)) return formatProblemNumber(value);
  for (let bottom = 2; bottom <= MAX_SHOWN_DENOMINATOR; bottom += 1) {
    const top = value * bottom;
    if (Math.abs(top - Math.round(top)) < 1e-9) return `${Math.round(top)}/${bottom}`;
  }
  return formatProblemNumber(value);
};

export interface IProblemGrade {
  isCorrect: boolean;
  /** The right answer for these values, as shown to the learner. */
  expected: string;
  /** The author's note on this particular wrong answer, or `''`. */
  mistake: string;
}

const isSameAnswer = (expected: string, response: string, values: ProblemValues, tolerance: number): boolean => {
  const target = evaluateProblemExpression(expected, values);
  const given = numberFromResponse(response);
  if (target !== null && given !== null) return Math.abs(target - given) <= tolerance + 1e-9;
  return target === null && normaliseWords(expected) === normaliseWords(response);
};

/**
 * Grades one response. The learning app and the server call this same function, so a mark the
 * learner sees is the mark that is stored.
 */
export const gradeProblem = (problem: IProblem, values: ProblemValues, response: string): IProblemGrade => {
  const tolerance = problem.tolerance ?? 0;
  const accepted = problem.kind === 'input' ? [problem.answer, ...(problem.accept ?? [])] : [problem.answer];
  const target = evaluateProblemExpression(problem.answer, values);
  // An explore answer is shown as a stop the slider can reach.
  const stop =
    problem.kind === 'explore' && target !== null ? exploreStopNear(problem.sliders[0], target, tolerance) : null;
  const expected = target === null ? problem.answer : formatExpected(problem.answer, stop ?? target);
  if (!response.trim()) return { isCorrect: false, expected, mistake: '' };
  const isCorrect = accepted.some((answer) => isSameAnswer(answer, response, values, tolerance));
  const mistake = isCorrect
    ? ''
    : ((problem.mistakes ?? []).find((entry) => isSameAnswer(entry.answer, response, values, tolerance))?.why ?? '');
  return { isCorrect, expected, mistake };
};
