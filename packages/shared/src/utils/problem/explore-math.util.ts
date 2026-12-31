/** The arithmetic behind the `explore` charts that fit, update or reshuffle data. */

export interface IPoint {
  x: number;
  y: number;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const mean = (values: number[]) => sum(values) / values.length;

/** `[x1, y1, x2, y2, …]` as points. */
export const pointsOf = (data: number[]): IPoint[] =>
  Array.from({ length: Math.floor(data.length / 2) }, (_unused, index) => ({
    x: data[2 * index],
    y: data[2 * index + 1],
  }));

export interface ILine {
  slope: number;
  intercept: number;
}

/** The least-squares line; flat through the mean when every x is the same. */
export const bestLine = (points: IPoint[]): ILine => {
  const xBar = mean(points.map((point) => point.x));
  const yBar = mean(points.map((point) => point.y));
  const spread = sum(points.map((point) => (point.x - xBar) ** 2));
  const slope = spread ? sum(points.map((point) => (point.x - xBar) * (point.y - yBar))) / spread : 0;
  return { slope, intercept: yBar - slope * xBar };
};

export const squaredError = (points: IPoint[], line: ILine): number =>
  sum(points.map((point) => (point.y - (line.intercept + line.slope * point.x)) ** 2));

/** Pearson's r; 0 when either side does not vary. */
export const correlationOf = (points: IPoint[]): number => {
  const xBar = mean(points.map((point) => point.x));
  const yBar = mean(points.map((point) => point.y));
  const across = sum(points.map((point) => (point.x - xBar) ** 2));
  const up = sum(points.map((point) => (point.y - yBar) ** 2));
  return across && up ? sum(points.map((point) => (point.x - xBar) * (point.y - yBar))) / Math.sqrt(across * up) : 0;
};

/**
 * The height of a Beta(a, b) curve at `p`, as a share of its own peak, so curves of very different
 * sharpness can be drawn at one height.
 */
export const betaShape = (a: number, b: number) => {
  const log = (p: number) => (a - 1) * Math.log(p) + (b - 1) * Math.log(1 - p);
  const grid = Array.from({ length: 199 }, (_unused, index) => (index + 1) / 200);
  const peak = Math.max(...grid.map(log));
  return (p: number): number => (p <= 0 || p >= 1 ? 0 : Math.exp(log(p) - peak));
};

/** A repeatable stream of numbers in [0, 1) (mulberry32). */
export const randomFrom = (seed: number) => {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** Mean of the first `split` values minus the mean of the rest. */
export const gapOf = (values: number[], split: number): number =>
  mean(values.slice(0, split)) - mean(values.slice(split));

/** The gap after each of `draws` reshuffles of the group labels. */
export const shuffledGaps = (values: number[], split: number, draws: number, seed: number): number[] => {
  const random = randomFrom(seed);
  return Array.from({ length: draws }, () => {
    const deck = [...values];
    for (let last = deck.length - 1; last > 0; last -= 1) {
      const pick = Math.floor(random() * (last + 1));
      [deck[last], deck[pick]] = [deck[pick], deck[last]];
    }
    return gapOf(deck, split);
  });
};

/** The polynomial of this degree closest to the points by least squares, with x taken from −1 to 1. */
export const polynomialFit = (points: IPoint[], degree: number): ((x: number) => number) => {
  const size = degree + 1;
  // Normal equations, solved by elimination with the largest pivot first.
  const rows = Array.from({ length: size }, (_unused, row) => [
    ...Array.from({ length: size }, (_inner, column) => sum(points.map((point) => point.x ** (row + column)))),
    sum(points.map((point) => point.y * point.x ** row)),
  ]);
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row;
    }
    [rows[column], rows[pivot]] = [rows[pivot], rows[column]];
    for (let row = 0; row < size; row += 1) {
      if (row === column || !rows[column][column]) continue;
      const factor = rows[row][column] / rows[column][column];
      rows[row] = rows[row].map((value, index) => value - factor * rows[column][index]);
    }
  }
  const weights = rows.map((row, index) => (row[index] ? row[size] / row[index] : 0));
  return (x: number) => weights.reduce((total, weight, power) => total + weight * x ** power, 0);
};

export const meanSquaredError = (points: IPoint[], predict: (x: number) => number): number =>
  mean(points.map((point) => (point.y - predict(point.x)) ** 2));

/** How many points the `complexity` chart trains on, and tests on. */
export const COMPLEXITY_POINTS = 12;
const COMPLEXITY_NOISE = 0.3;

/**
 * Training and test points scattered round one smooth curve, x from −1 to 1. The training points
 * are evenly spaced and the test points fall between them.
 */
export const complexityData = (seed: number): { train: IPoint[]; test: IPoint[] } => {
  const random = randomFrom(seed);
  const noise = () => COMPLEXITY_NOISE * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const at = (x: number): IPoint => ({ x, y: Math.sin(2.4 * x) + 0.5 * x + noise() });
  const step = 2 / COMPLEXITY_POINTS;
  return {
    train: Array.from({ length: COMPLEXITY_POINTS }, (_unused, index) => at(-1 + step * (index + 0.25))),
    test: Array.from({ length: COMPLEXITY_POINTS }, (_unused, index) => at(-1 + step * (index + 0.75))),
  };
};
