/**
 * Figures for statistics lessons, drawn from data like svg.mjs: dot plots, histograms, box plots,
 * density curves with shaded areas, PMF and CDF, line plots on a numeric axis, scatter with a fitted
 * line, probability trees, two-way tables, confusion matrices, ROC and PR curves, heatmaps, Markov
 * chains and stacks of confidence intervals. Each returns one SVG string on a white ground.
 *
 * Figures invert in dark mode, so meaning is never carried by colour alone: every series is
 * labelled on the plot and a second series is dashed.
 *
 * `stats` holds the arithmetic the figures use, so a lesson quotes the same numbers it draws.
 *
 * Use from a lesson file: import { histogram, density, dist, stats } from '<repo>/tools/course-agent/statfig.mjs';
 */

const FONT = 'Arial, sans-serif';
// Lessons are read on phones, where a figure is about 340px wide: drawn narrow, its text stays readable.
const WIDTH = 480;
const INK = '#1f2937';
const MUTED = '#6b7280';
const GRID = '#e5e7eb';
const BLUE = '#2563eb';
const BLUE_FILL = '#bfdbfe';
const ORANGE = '#ea580c';
const ORANGE_FILL = '#fed7aa';
const GREEN = '#16a34a';
const GREEN_FILL = '#dcfce7';
const PURPLE = '#7c3aed';
const SERIES = [BLUE, ORANGE, GREEN, PURPLE];
const DASHES = ['', '8 5', '2 4', '10 4 2 4'];

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r2 = (value) => Math.round(value * 100) / 100;
/** A number as a lesson would write it: at most `places` decimals, no trailing zeros. */
const fmt = (value, places = 2) => (typeof value === 'number' ? String(Number(value.toFixed(places))) : String(value));

/** A count with Indian digit grouping: 9,405 and 1,00,000. */
const grouped = (value) => (Number.isInteger(value) ? value.toLocaleString('en-IN') : fmt(value));

const wrap = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="${FONT}">` +
  `<rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"/>${body}</svg>`;

/** `halo` puts a white edge round the letters, for a label that sits on a line or a curve. */
const text = (
  x,
  y,
  value,
  { size = 14, anchor = 'middle', fill = INK, weight = 'normal', rotate = 0, halo = false } = {},
) =>
  `<text x="${r2(x)}" y="${r2(y)}" font-size="${size}" text-anchor="${anchor}" fill="${fill}" font-weight="${weight}"${
    rotate ? ` transform="rotate(${rotate} ${r2(x)} ${r2(y)})"` : ''
  }${halo ? ' stroke="#ffffff" stroke-width="4" paint-order="stroke" stroke-linejoin="round"' : ''}>${esc(value)}</text>`;

const seg = (x1, y1, x2, y2, { stroke = INK, width = 1.5, dash = '' } = {}) =>
  `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${stroke}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;

const box = (x, y, w, h, { fill = 'none', stroke = INK, width = 1.5, dash = '', rx = 0 } = {}) =>
  `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"${
    dash ? ` stroke-dasharray="${dash}"` : ''
  }/>`;

const dot = (x, y, r, { fill = BLUE, stroke = 'none' } = {}) =>
  `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`;

const poly = (points, { stroke = BLUE, width = 2.5, dash = '', fill = 'none', opacity = 1 } = {}) =>
  `<path d="${points.map(([x, y], i) => `${i ? 'L' : 'M'} ${r2(x)} ${r2(y)}`).join(' ')}${fill === 'none' ? '' : ' Z'}" fill="${fill}"${
    opacity < 1 ? ` fill-opacity="${opacity}"` : ''
  } stroke="${stroke}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''} stroke-linejoin="round"/>`;

const arrowHead = (x, y, angle, fill = INK) => {
  const back = [x - 11 * Math.cos(angle), y - 11 * Math.sin(angle)];
  const left = [back[0] + 5 * Math.sin(angle), back[1] - 5 * Math.cos(angle)];
  const right = [back[0] - 5 * Math.sin(angle), back[1] + 5 * Math.cos(angle)];
  return `<path d="M ${r2(x)} ${r2(y)} L ${r2(left[0])} ${r2(left[1])} L ${r2(right[0])} ${r2(right[1])} Z" fill="${fill}"/>`;
};

/** Tick values covering [lo, hi] at a step of 1, 2, 2.5 or 5 times a power of ten. */
const ticksFor = (lo, hi, count = 6) => {
  const raw = (hi - lo) / count || 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw - 1e-12);
  const ticks = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step)
    ticks.push(Number(v.toPrecision(12)));
  return ticks;
};

/** [lo, hi] widened to whole tick steps. */
const niceDomain = (lo, hi, count = 6) => {
  if (lo === hi) return [lo - 1, hi + 1];
  const ticks = ticksFor(lo, hi, count);
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : hi - lo;
  return [Math.floor(lo / step + 1e-9) * step, Math.ceil(hi / step - 1e-9) * step];
};

/**
 * The plot area every chart shares: title, axes, ticks, grid and the two functions that place a
 * value. `y: null` draws no vertical axis (a density curve's height is not a quantity to read).
 */
const frame = ({
  width = WIDTH,
  height = 380,
  title = '',
  xLabel = '',
  yLabel = '',
  x,
  y,
  right = 24,
  xTicks,
  yTicks,
  grid = true,
  topPad = 0,
}) => {
  const left = y ? 62 : 24;
  const top = (title ? 48 : 22) + topPad;
  const bottom = xLabel ? 62 : 40;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const baseY = top + plotH;
  const px = (v) => left + ((v - x[0]) / (x[1] - x[0])) * plotW;
  const py = y ? (v) => baseY - ((v - y[0]) / (y[1] - y[0])) * plotH : () => baseY;
  let body = title ? text(width / 2, 28, title, { size: 16, weight: 'bold' }) : '';
  if (y) {
    for (const v of yTicks ?? ticksFor(y[0], y[1], 5)) {
      if (grid) body += seg(left, py(v), left + plotW, py(v), { stroke: GRID, width: 1 });
      body += text(left - 8, py(v) + 5, fmt(v), { anchor: 'end', size: 13, fill: MUTED });
    }
    body += seg(left, top, left, baseY);
    if (yLabel) body += text(16, top + plotH / 2, yLabel, { rotate: -90, size: 13, fill: MUTED });
  }
  for (const v of xTicks ?? ticksFor(x[0], x[1], 7)) {
    body += seg(px(v), baseY, px(v), baseY + 5);
    body += text(px(v), baseY + 20, fmt(v), { size: 13, fill: MUTED });
  }
  body += seg(left, baseY, left + plotW, baseY);
  if (xLabel) body += text(left + plotW / 2, height - 14, xLabel, { size: 13, fill: MUTED });
  return { body, px, py, left, top, plotW, plotH, baseY, width, height };
};

/** Vertical dashed markers with a label above the plot; labels alternate height so close ones stay apart. */
const drawMarks = (f, marks) => {
  const placed = [...marks].sort((a, b) => a.at - b.at);
  return placed
    .map(({ at, label, color = INK }, index) => {
      const x = f.px(at);
      const near = (other) => other && Math.abs(f.px(other.at) - x) < 130;
      // Two markers close together write their labels outwards, away from each other's line.
      let anchor = x > f.left + f.plotW - 60 ? 'end' : x < f.left + 60 ? 'start' : 'middle';
      if (near(placed[index + 1])) anchor = 'end';
      else if (near(placed[index - 1])) anchor = 'start';
      const shift = anchor === 'end' ? -6 : anchor === 'start' ? 6 : 0;
      return (
        seg(x, f.top + (anchor === 'middle' ? 6 : -8), x, f.baseY, { stroke: color, width: 2, dash: '6 4' }) +
        text(x + shift, f.top, label, { size: 13, weight: 'bold', fill: color, anchor, halo: true })
      );
    })
    .join('');
};

/* ------------------------------------------------------------------ arithmetic */

const sum = (values) => values.reduce((a, b) => a + b, 0);
const mean = (values) => sum(values) / values.length;
const sorted = (values) => [...values].sort((a, b) => a - b);
/** Quantile by linear interpolation between order statistics (NumPy's and pandas' default). */
const quantile = (values, q) => {
  const s = sorted(values);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  return s[lo] + (pos - lo) * ((s[Math.min(lo + 1, s.length - 1)] ?? s[lo]) - s[lo]);
};
const median = (values) => quantile(values, 0.5);
/** Variance; `sample: true` divides by n − 1. */
const variance = (values, { sample = true } = {}) => {
  const m = mean(values);
  return sum(values.map((v) => (v - m) ** 2)) / (values.length - (sample ? 1 : 0));
};
const sd = (values, options) => Math.sqrt(variance(values, options));
const fiveNumber = (values) => [0, 0.25, 0.5, 0.75, 1].map((q) => quantile(values, q));
const covariance = (points) => {
  const mx = mean(points.map((p) => p[0]));
  const my = mean(points.map((p) => p[1]));
  return sum(points.map(([x, y]) => (x - mx) * (y - my))) / (points.length - 1);
};
const correlation = (points) => covariance(points) / (sd(points.map((p) => p[0])) * sd(points.map((p) => p[1])));
/** Least-squares line y = intercept + slope·x. */
const linearFit = (points) => {
  const slope = covariance(points) / variance(points.map((p) => p[0]));
  return { slope, intercept: mean(points.map((p) => p[1])) - slope * mean(points.map((p) => p[0])) };
};

const logGamma = (z) => {
  const g = [
    76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.001208650973866179,
    -0.000005395239384953,
  ];
  let series = 1.000000000190015;
  g.forEach((c, i) => (series += c / (z + i + 1)));
  return -(z + 5.5) + (z + 0.5) * Math.log(z + 5.5) + Math.log((2.5066282746310005 * series) / z);
};
const choose = (n, k) => Math.round(Math.exp(logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1)));
/** Standard normal CDF (Abramowitz–Stegun 7.1.26, error under 1.5e-7). */
const normalCdf = (x, mu = 0, sigma = 1) => {
  const z = (x - mu) / (sigma * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return 0.5 * (1 + Math.sign(z) * erf);
};

/** A repeatable random source (mulberry32), so a simulated figure is the same on every build. */
const rng = (seed = 1) => {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = (mu = 0, sigma = 1) =>
    mu + sigma * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return { next, normal, pick: (list) => list[Math.floor(next() * list.length)] };
};

/** Probability densities and mass functions, as functions of x (or k). */
export const dist = {
  normal:
    (mu = 0, sigma = 1) =>
    (x) =>
      Math.exp(-0.5 * ((x - mu) / sigma) ** 2) / (sigma * Math.sqrt(2 * Math.PI)),
  uniform: (a, b) => (x) => (x >= a && x <= b ? 1 / (b - a) : 0),
  exponential: (rate) => (x) => (x < 0 ? 0 : rate * Math.exp(-rate * x)),
  t: (df) => (x) =>
    Math.exp(logGamma((df + 1) / 2) - logGamma(df / 2)) /
    Math.sqrt(df * Math.PI) /
    (1 + (x * x) / df) ** ((df + 1) / 2),
  chiSquare: (k) => (x) =>
    x <= 0 ? 0 : Math.exp((k / 2 - 1) * Math.log(x) - x / 2 - (k / 2) * Math.LN2 - logGamma(k / 2)),
  beta: (a, b) => (x) =>
    x <= 0 || x >= 1
      ? 0
      : Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) + logGamma(a + b) - logGamma(a) - logGamma(b)),
  binomial: (n, p) => (k) => choose(n, k) * p ** k * (1 - p) ** (n - k),
  poisson: (rate) => (k) => Math.exp(k * Math.log(rate) - rate - logGamma(k + 1)),
  geometric: (p) => (k) => (1 - p) ** (k - 1) * p,
};

export const stats = {
  sum,
  mean,
  median,
  quantile,
  variance,
  sd,
  fiveNumber,
  covariance,
  correlation,
  linearFit,
  normalCdf,
  choose,
  rng,
};

/* ------------------------------------------------------------------ one variable */

/**
 * Dot plot: one dot per value, placed to the nearest `step` and stacked. Left out, `step` is the
 * smallest round number that keeps a dot readable on a phone, so pass it when exact places matter. `marks` = [{ at, label }] draws labelled vertical lines (mean, median).
 */
export const dotPlot = (
  values,
  { title = '', xLabel = '', step, marks = [], domain, width = WIDTH, height, color = BLUE } = {},
) => {
  const lo = Math.min(...values, ...marks.map((m) => m.at));
  const hi = Math.max(...values, ...marks.map((m) => m.at));
  const x = domain ?? niceDomain(lo, hi);
  // A dot must stay readable on a phone, so the bin is the smallest round step about 16 px wide.
  const perUnit = (width - 52) / (x[1] - x[0]);
  const bin =
    step ??
    [1, 2, 5, 10, 20, 50, 100]
      .map((m) => m * 10 ** Math.floor(Math.log10(16 / perUnit)))
      .find((s) => s * perUnit >= 15.5 && (s >= 1 || !values.every(Number.isInteger)));
  const counts = new Map();
  values.forEach((v) => {
    const key = Number((Math.round(v / bin) * bin).toPrecision(12));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const tallest = Math.max(...counts.values());
  const marksRoom = marks.length ? 30 : 8;
  const radius = Math.min(9, (bin * perUnit) / 2);
  const tall = height ?? (title ? 48 : 22) + (xLabel ? 62 : 40) + marksRoom + Math.max(4, tallest) * radius * 2 + 6;
  const f = frame({ width, height: tall, title, xLabel, x, y: null, right: 28 });
  let body = f.body + drawMarks(f, marks);
  for (const [key, count] of counts) {
    for (let i = 0; i < count; i += 1)
      body += dot(f.px(key), f.baseY - radius - 2 - i * radius * 2, radius * 0.88, { fill: color });
  }
  return wrap(width, tall, body);
};

/**
 * Histogram of raw `values` in bins of `binWidth` starting at `start`, or of ready-made
 * `bins` = [[from, to, count], ...]. `curve` is a density drawn over the bars, scaled to the counts.
 */
export const histogram = (
  values,
  {
    bins,
    binWidth,
    start,
    title = '',
    xLabel = '',
    yLabel = 'Count',
    marks = [],
    curve,
    labels = true,
    width = WIDTH,
    height = 380,
    color = BLUE_FILL,
  } = {},
) => {
  let rows = bins;
  if (!rows) {
    const lo = Math.min(...values);
    const w =
      binWidth ??
      ticksFor(lo, Math.max(...values), 8)
        .slice(0, 2)
        .reduce((a, b) => b - a);
    // `start` fixes where the bin edges fall; bins are added below it if a value needs them.
    const first = start === undefined ? Math.floor(lo / w) * w : start - Math.max(0, Math.ceil((start - lo) / w)) * w;
    const count = Math.max(1, Math.ceil((Math.max(...values) - first) / w + 1e-9));
    rows = Array.from({ length: count }, (_, i) => [first + i * w, first + (i + 1) * w, 0]);
    // A value on an edge belongs to the bin it starts; the top edge belongs to the last bin.
    values.forEach((v) => (rows[Math.min(count - 1, Math.floor((v - first) / w + 1e-9))][2] += 1));
  }
  const total = sum(rows.map((r) => r[2]));
  const x = [rows[0][0], rows[rows.length - 1][1]];
  const y = niceDomain(0, Math.max(...rows.map((r) => r[2])) * (marks.length ? 1.25 : 1.1), 5);
  const f = frame({
    width,
    height,
    title,
    xLabel,
    yLabel,
    x,
    y,
    xTicks: rows.length <= 12 ? [...rows.map((r) => r[0]), x[1]] : undefined,
    // Whole counts never get a half-way tick.
    yTicks: rows.every((r) => Number.isInteger(r[2])) ? ticksFor(y[0], y[1], 5).filter(Number.isInteger) : undefined,
  });
  let body = f.body;
  let labelsOut = '';
  rows.forEach(([from, to, count]) => {
    body += box(f.px(from), f.py(count), f.px(to) - f.px(from), f.baseY - f.py(count), {
      fill: color,
      stroke: BLUE,
      width: 1.5,
    });
    if (labels && count)
      labelsOut += text((f.px(from) + f.px(to)) / 2, f.py(count) - 6, count, {
        size: 13,
        weight: 'bold',
        halo: Boolean(curve),
      });
  });
  if (curve) {
    const w = rows[0][1] - rows[0][0];
    const points = Array.from({ length: 121 }, (_, i) => x[0] + ((x[1] - x[0]) * i) / 120).map((v) => [
      f.px(v),
      f.py(curve(v) * total * w),
    ]);
    body += poly(points, { stroke: ORANGE, dash: '8 5' });
  }
  return wrap(width, height, body + labelsOut + drawMarks(f, marks));
};

/**
 * Box plots, one row per group: `groups` = [[label, values], ...]. Whiskers reach the furthest value
 * within 1.5 × IQR of the box; anything beyond is drawn as an outlier. A single group has its
 * five-number summary written under it (max is the largest value, outlier or not).
 */
export const boxPlot = (groups, { title = '', xLabel = '', domain, width = WIDTH, height } = {}) => {
  const all = groups.flatMap(([, v]) => v);
  const x = domain ?? niceDomain(Math.min(...all), Math.max(...all));
  const rowH = 86;
  const h = height ?? (title ? 48 : 22) + (xLabel ? 62 : 40) + rowH * groups.length;
  const f = frame({ width, height: h, title, xLabel, x, y: null, right: 28 });
  const labelW = groups.length > 1 ? Math.max(...groups.map(([label]) => String(label).length)) * 8 + 14 : 0;
  const px = (v) => f.left + labelW + ((v - x[0]) / (x[1] - x[0])) * (f.plotW - labelW);
  let body = title ? text(width / 2, 28, title, { size: 16, weight: 'bold' }) : '';
  for (const v of ticksFor(x[0], x[1], 7)) {
    body += seg(px(v), f.baseY, px(v), f.baseY + 5) + text(px(v), f.baseY + 20, fmt(v), { size: 13, fill: MUTED });
  }
  body += seg(px(x[0]), f.baseY, px(x[1]), f.baseY);
  if (xLabel) body += text((px(x[0]) + px(x[1])) / 2, h - 14, xLabel, { size: 13, fill: MUTED });
  groups.forEach(([label, values], index) => {
    const [, q1, med, q3] = fiveNumber(values);
    const fence = 1.5 * (q3 - q1);
    const inside = values.filter((v) => v >= q1 - fence && v <= q3 + fence);
    const lo = Math.min(...inside);
    const hi = Math.max(...inside);
    const cy = f.top + rowH * index + 34;
    if (labelW) body += text(f.left, cy + 5, label, { anchor: 'start', size: 14, weight: 'bold' });
    body += seg(px(lo), cy, px(q1), cy, { width: 2 }) + seg(px(q3), cy, px(hi), cy, { width: 2 });
    body += seg(px(lo), cy - 10, px(lo), cy + 10, { width: 2 }) + seg(px(hi), cy - 10, px(hi), cy + 10, { width: 2 });
    body += box(px(q1), cy - 20, px(q3) - px(q1), 40, { fill: BLUE_FILL, stroke: BLUE, width: 2 });
    body += seg(px(med), cy - 20, px(med), cy + 20, { stroke: INK, width: 3 });
    values
      .filter((v) => !inside.includes(v))
      .forEach((v) => (body += dot(px(v), cy, 5, { fill: '#ffffff', stroke: ORANGE })));
    if (groups.length === 1) {
      const five = fiveNumber(values);
      const line = ['min', 'Q1', 'median', 'Q3', 'max'].map((name, i) => `${name} ${fmt(five[i])}`).join('   ·   ');
      body += text((px(x[0]) + px(x[1])) / 2, cy + 44, line, { size: 13, fill: INK });
    }
  });
  return wrap(width, h, body);
};

/* ------------------------------------------------------------------ distributions */

/**
 * Density curves: `curves` = [{ name, fn, color?, dash? }] (use `dist.normal(0, 1)` for `fn`), over
 * `x` = [from, to]. `shade` = [{ from, to, label, of? }] fills the area under curve `of` (0) and
 * labels it; `marks` = [{ at, label }]. The height axis is hidden: the reading is an area.
 */
export const density = (
  curves,
  { x, shade = [], marks = [], title = '', xLabel = '', xTicks, width = WIDTH, height = 340 } = {},
) => {
  const f = frame({ width, height, title, xLabel, x, y: null, xTicks, right: 24 });
  const steps = 160;
  const xs = Array.from({ length: steps + 1 }, (_, i) => x[0] + ((x[1] - x[0]) * i) / steps);
  const peak = Math.max(...curves.flatMap((c) => xs.map((v) => c.fn(v)).filter(Number.isFinite)));
  const headroom = marks.length ? 44 : 24;
  const py = (d) => f.baseY - (Math.min(d, peak) / peak) * (f.plotH - headroom);
  let body = f.body;
  shade.forEach(({ from, to, label, of = 0, color = BLUE_FILL }) => {
    const a = Math.max(from, x[0]);
    const b = Math.min(to, x[1]);
    const inner = Array.from({ length: 61 }, (_, i) => a + ((b - a) * i) / 60);
    body += poly([[f.px(a), f.baseY], ...inner.map((v) => [f.px(v), py(curves[of].fn(v))]), [f.px(b), f.baseY]], {
      stroke: 'none',
      width: 0,
      fill: color,
    });
    if (label) {
      const mid = (a + b) / 2;
      const top = py(curves[of].fn(mid));
      // A thin tail has no room inside it, so its label sits above with a pointer.
      if (f.baseY - top > 44 && f.px(b) - f.px(a) > String(label).length * 7) {
        body += text(f.px(mid), (top + f.baseY) / 2 + 5, label, { size: 14, weight: 'bold' });
      } else {
        const ly = Math.min(top - 26, f.baseY - 60);
        body += seg(f.px(mid), ly + 5, f.px(mid), f.baseY - (f.baseY - top) / 2, { stroke: MUTED, width: 1 });
        body += text(f.px(mid), ly, label, {
          size: 14,
          weight: 'bold',
          anchor: f.px(mid) > f.left + f.plotW - 50 ? 'end' : f.px(mid) < f.left + 50 ? 'start' : 'middle',
        });
      }
    }
  });
  curves.forEach((curve, index) => {
    const color = curve.color ?? SERIES[index % SERIES.length];
    body += poly(
      xs.map((v) => [f.px(v), py(curve.fn(v))]),
      { stroke: color, dash: curve.dash ?? DASHES[index % DASHES.length] },
    );
    if (curve.name) {
      const at = xs.reduce((best, v) => (curve.fn(v) > curve.fn(best) ? v : best), xs[0]);
      body += text(f.px(at), py(curve.fn(at)) - 8, curve.name, {
        size: 13,
        weight: 'bold',
        fill: color,
        anchor: f.px(at) < f.left + 60 ? 'start' : 'middle',
      });
    }
  });
  return wrap(width, height, body + drawMarks(f, marks));
};

/**
 * Probability mass function: `pairs` = [[k, probability], ...]. `highlight` is the list of k drawn
 * in the second colour and hatched by a thick outline (an event such as "at least 8").
 */
export const pmf = (
  pairs,
  { title = '', xLabel = '', yLabel = 'Probability', highlight = [], labels = true, width = WIDTH, height = 360 } = {},
) => {
  const ks = pairs.map((p) => p[0]);
  const gap = ks.length > 1 ? ks[1] - ks[0] : 1;
  const x = [ks[0] - gap * 0.7, ks[ks.length - 1] + gap * 0.7];
  const y = niceDomain(0, Math.max(...pairs.map((p) => p[1])) * 1.12, 5);
  const f = frame({ width, height, title, xLabel, yLabel, x, y, xTicks: ks.length <= 21 ? ks : undefined });
  const barW = Math.min(34, (f.px(ks[0] + gap) - f.px(ks[0])) * 0.6);
  const showLabels = labels && ks.length <= 12;
  let body = f.body;
  pairs.forEach(([k, p]) => {
    const on = highlight.includes(k);
    body += box(f.px(k) - barW / 2, f.py(p), barW, f.baseY - f.py(p), {
      fill: on ? ORANGE_FILL : BLUE_FILL,
      stroke: on ? ORANGE : BLUE,
      width: on ? 3 : 1.5,
    });
    if (showLabels) body += text(f.px(k), f.py(p) - 6, fmt(p, 3), { size: 12, weight: on ? 'bold' : 'normal' });
  });
  return wrap(width, height, body);
};

/** Cumulative distribution of a discrete variable as a step function: `pairs` = [[k, probability], ...]. */
export const cdfSteps = (pairs, { title = '', xLabel = '', yLabel = 'P(X ≤ x)', width = WIDTH, height = 360 } = {}) => {
  const ks = pairs.map((p) => p[0]);
  const gap = ks.length > 1 ? ks[1] - ks[0] : 1;
  const x = [ks[0] - gap, ks[ks.length - 1] + gap];
  const f = frame({ width, height, title, xLabel, yLabel, x, y: [0, 1], xTicks: ks.length <= 21 ? ks : undefined });
  let body = f.body;
  let running = 0;
  body += seg(f.px(x[0]), f.py(0), f.px(ks[0]), f.py(0), { stroke: BLUE, width: 2.5 });
  pairs.forEach(([k, p], index) => {
    const before = running;
    running += p;
    const end = index === pairs.length - 1 ? x[1] : ks[index + 1];
    body += seg(f.px(k), f.py(before), f.px(k), f.py(running), { stroke: BLUE, width: 1, dash: '3 3' });
    body += seg(f.px(k), f.py(running), f.px(end), f.py(running), { stroke: BLUE, width: 2.5 });
    body +=
      dot(f.px(k), f.py(running), 4.5, { fill: BLUE }) +
      dot(f.px(k), f.py(before), 4.5, { fill: '#ffffff', stroke: BLUE });
  });
  return wrap(width, height, body);
};

/* ------------------------------------------------------------------ two variables */

/**
 * Lines on a numeric x axis: `series` = [{ name, points: [[x, y], ...], dash?, dots? }]. Each line
 * is named at its right end. `marks` = [{ at, label }] are vertical, `levels` = [{ at, label }]
 * horizontal. For running proportions, loss and likelihood curves, bias and variance, entropy.
 */
export const lines = (
  series,
  {
    title = '',
    xLabel = '',
    yLabel = '',
    x,
    y,
    marks = [],
    levels = [],
    xTicks,
    yTicks,
    width = WIDTH,
    height = 380,
  } = {},
) => {
  const all = series.flatMap((s) => s.points);
  const xd = x ?? niceDomain(Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])));
  const yd =
    y ??
    niceDomain(
      Math.min(...all.map((p) => p[1]), ...levels.map((l) => l.at)),
      Math.max(...all.map((p) => p[1]), ...levels.map((l) => l.at)),
      5,
    );
  const named = series.filter((s) => s.name);
  const right = named.length ? Math.max(...named.map((s) => s.name.length)) * 7.5 + 18 : 24;
  const f = frame({ width, height, title, xLabel, yLabel, x: xd, y: yd, right, xTicks, yTicks });
  let body = f.body;
  let levelLabels = '';
  levels.forEach(({ at, label }) => {
    body += seg(f.left, f.py(at), f.left + f.plotW, f.py(at), { stroke: MUTED, width: 1.5, dash: '6 4' });
    if (label)
      levelLabels += text(f.left + f.plotW - 6, f.py(at) - 8, label, {
        anchor: 'end',
        size: 13,
        weight: 'bold',
        halo: true,
      });
  });
  const ends = [];
  series.forEach((s, index) => {
    const color = s.color ?? SERIES[index % SERIES.length];
    body += poly(
      s.points.map(([vx, vy]) => [f.px(vx), f.py(vy)]),
      { stroke: color, dash: s.dash ?? DASHES[index % DASHES.length] },
    );
    if (s.dots) s.points.forEach(([vx, vy]) => (body += dot(f.px(vx), f.py(vy), 4, { fill: color })));
    if (s.name) ends.push({ name: s.name, color, y: f.py(s.points[s.points.length - 1][1]) });
  });
  // Lines that finish close together would print their names on top of each other.
  ends.sort((a, b) => a.y - b.y);
  ends.forEach((end, i) => {
    if (i && end.y - ends[i - 1].y < 17) end.y = ends[i - 1].y + 17;
    body += text(f.left + f.plotW + 8, end.y + 5, end.name, {
      anchor: 'start',
      size: 13,
      weight: 'bold',
      fill: end.color,
    });
  });
  return wrap(width, height, body + levelLabels + drawMarks(f, marks));
};

/**
 * Scatter plot of `points` = [[x, y], ...] (a third entry is a group index into `groups`).
 * `fit` draws the least-squares line, `residuals` the vertical gap from each point to it, `showR`
 * prints r, and `ring` = [index, ...] circles points worth pointing at.
 */
export const scatter = (
  points,
  {
    title = '',
    xLabel = '',
    yLabel = '',
    x,
    y,
    fit = false,
    residuals = false,
    showR = false,
    groups = [],
    ring = [],
    width = WIDTH,
    height = 400,
  } = {},
) => {
  const xd = x ?? niceDomain(Math.min(...points.map((p) => p[0])), Math.max(...points.map((p) => p[0])));
  const yd = y ?? niceDomain(Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1])), 5);
  const f = frame({ width, height, title, xLabel, yLabel, x: xd, y: yd, topPad: groups.length ? 22 : 0 });
  let body = f.body;
  const line = fit || residuals ? linearFit(points) : null;
  if (residuals) {
    points.forEach(
      ([vx, vy]) =>
        (body += seg(f.px(vx), f.py(vy), f.px(vx), f.py(line.intercept + line.slope * vx), {
          stroke: ORANGE,
          width: 2,
          dash: '4 3',
        })),
    );
  }
  if (line) {
    // Clip the line to the plot so a steep fit does not run through the title.
    const ends = xd
      .map((vx) => [vx, line.intercept + line.slope * vx])
      .map(([vx, vy]) => {
        if (vy >= yd[0] && vy <= yd[1]) return [vx, vy];
        const edge = vy < yd[0] ? yd[0] : yd[1];
        return [(edge - line.intercept) / line.slope, edge];
      });
    body += seg(f.px(ends[0][0]), f.py(ends[0][1]), f.px(ends[1][0]), f.py(ends[1][1]), { stroke: INK, width: 2.5 });
  }
  points.forEach(([vx, vy, group = 0], index) => {
    const color = SERIES[group % SERIES.length];
    // The second group is hollow, so the groups differ by shape of mark as well as colour.
    body += dot(f.px(vx), f.py(vy), 5.5, group % 2 ? { fill: '#ffffff', stroke: color } : { fill: color });
    if (ring.includes(index))
      body += `<circle cx="${r2(f.px(vx))}" cy="${r2(f.py(vy))}" r="12" fill="none" stroke="${ORANGE}" stroke-width="2.5"/>`;
  });
  if (showR)
    body += text(f.left + 12, f.top + 18, `r = ${fmt(correlation(points))}`, {
      anchor: 'start',
      size: 15,
      weight: 'bold',
      halo: true,
    });
  // The key sits in its own row above the plot, where no point can land on it.
  let lx = f.left + 8;
  groups.forEach((name, index) => {
    const color = SERIES[index % SERIES.length];
    body +=
      dot(lx, f.top - 16, 5.5, index % 2 ? { fill: '#ffffff', stroke: color } : { fill: color }) +
      text(lx + 12, f.top - 11, name, { anchor: 'start', size: 13 });
    lx += name.length * 7.5 + 44;
  });
  return wrap(width, height, body);
};

/**
 * Heatmap of a square table, for a correlation matrix: `labels` name rows and columns, `matrix`
 * holds values in [-1, 1]. Every cell prints its value; positive cells are blue, negative orange.
 */
export const heatmap = (labels, matrix, { title = '', width = 560 } = {}) => {
  const labelW = Math.max(...labels.map((l) => l.length)) * 8 + 16;
  const top = (title ? 48 : 16) + 26;
  const cell = (width - labelW - 16) / labels.length;
  const height = top + cell * labels.length + 16;
  let body = title ? text(width / 2, 28, title, { size: 16, weight: 'bold' }) : '';
  labels.forEach((label, i) => {
    body += text(labelW + cell * i + cell / 2, top - 9, label, { size: 13, weight: 'bold' });
    body += text(labelW - 8, top + cell * i + cell / 2 + 5, label, { size: 13, weight: 'bold', anchor: 'end' });
  });
  matrix.forEach((row, ri) =>
    row.forEach((value, ci) => {
      const strength = Math.min(1, Math.abs(value));
      body += `<rect x="${r2(labelW + cell * ci)}" y="${r2(top + cell * ri)}" width="${r2(cell)}" height="${r2(cell)}" fill="${value >= 0 ? BLUE : ORANGE}" fill-opacity="${r2(0.08 + strength * 0.55)}" stroke="#ffffff" stroke-width="2"/>`;
      body += text(labelW + cell * ci + cell / 2, top + cell * ri + cell / 2 + 6, fmt(value), {
        size: cell > 70 ? 16 : 13,
        weight: 'bold',
      });
    }),
  );
  return wrap(width, height, body);
};

/* ------------------------------------------------------------------ probability */

/**
 * Probability tree, left to right. `root` = { children: [{ label, p, children? }] }; `p` is written
 * as given ('0.3' or '3/10'). `ends` = true writes each path's product at its leaf (from numeric `value`).
 */
export const tree = (root, { title = '', ends = true, width = WIDTH } = {}) => {
  const leaves = [];
  const depthOf = (node) => (node.children?.length ? 1 + Math.max(...node.children.map(depthOf)) : 0);
  const depth = depthOf(root);
  const rowH = 46;
  const place = (node, level, product) => {
    node.level = level;
    node.product = product;
    if (!node.children?.length) {
      node.row = leaves.length;
      leaves.push(node);
      return;
    }
    node.children.forEach((child) => place(child, level + 1, product * (child.value ?? Number(child.p))));
    node.row = mean(node.children.map((c) => c.row));
  };
  place(root, 0, 1);
  const top = title ? 54 : 26;
  const height = top + rowH * leaves.length + 4;
  const endW = ends ? 96 : 12;
  const left = 22;
  const stepX = (width - left - endW - 70) / depth;
  const xOf = (level) => left + stepX * level;
  const yOf = (node) => top + rowH * node.row + rowH / 2 - 8;
  let body = title ? text(width / 2, 28, title, { size: 16, weight: 'bold' }) : '';
  const draw = (node) => {
    (node.children ?? []).forEach((child) => {
      const x1 = xOf(node.level) + (node.level ? 66 : 0);
      const x2 = xOf(child.level);
      body += seg(x1, yOf(node), x2, yOf(child), { stroke: MUTED, width: 2 });
      const mx = x1 + (x2 - x1) * 0.55;
      const my = yOf(node) + (yOf(child) - yOf(node)) * 0.55;
      body += box(mx - String(child.p).length * 4.2 - 5, my - 11, String(child.p).length * 8.4 + 10, 20, {
        fill: '#ffffff',
        stroke: 'none',
        width: 0,
      });
      body += text(mx, my + 5, child.p, { size: 13, fill: BLUE, weight: 'bold' });
      body += text(x2 + 6, yOf(child) + 5, child.label, { anchor: 'start', size: 14, weight: 'bold' });
      draw(child);
    });
  };
  body += dot(xOf(0), yOf(root), 5, { fill: INK });
  draw(root);
  if (ends) {
    leaves.forEach(
      (leaf) =>
        (body += text(width - 10, yOf(leaf) + 5, `= ${fmt(leaf.product, 4)}`, { anchor: 'end', size: 14, fill: INK })),
    );
  }
  return wrap(width, height, body);
};

/**
 * Two-way table of counts with totals: `rows` and `cols` are names, `counts[r][c]` the cells.
 * `highlight` = [[r, c], ...] outlines cells; use r or c = -1 for a whole column or row.
 */
export const twoWay = (
  rows,
  cols,
  counts,
  { title = '', corner = '', highlight = [], totals = true, width = 600 } = {},
) => {
  const top = title ? 48 : 14;
  const labelW = Math.max(...rows.map((r) => r.length), corner.length, 5) * 8.5 + 20;
  const nCols = cols.length + (totals ? 1 : 0);
  const cellW = (width - labelW - 14) / nCols;
  const cellH = 46;
  const height = top + cellH * (rows.length + 1 + (totals ? 1 : 0)) + 14;
  let body = title ? text(width / 2, 28, title, { size: 16, weight: 'bold' }) : '';
  const header = [...cols, ...(totals ? ['Total'] : [])];
  const table = [...counts.map((row) => [...row, ...(totals ? [sum(row)] : [])])];
  if (totals) table.push(header.map((_, c) => sum(table.map((row) => row[c]))));
  const names = [...rows, ...(totals ? ['Total'] : [])];
  body += text(14, top + cellH / 2 + 5, corner, { anchor: 'start', size: 13, fill: MUTED });
  header.forEach(
    (name, c) =>
      (body += text(labelW + cellW * c + cellW / 2, top + cellH / 2 + 5, name, { size: 14, weight: 'bold' })),
  );
  table.forEach((row, r) => {
    const y = top + cellH * (r + 1);
    body += text(14, y + cellH / 2 + 5, names[r], { anchor: 'start', size: 14, weight: 'bold' });
    row.forEach((value, c) => {
      const isTotal = totals && (r === rows.length || c === cols.length);
      const on = highlight.some(([hr, hc]) => (hr === r || hr === -1) && (hc === c || hc === -1)) && !isTotal;
      body += box(labelW + cellW * c, y, cellW, cellH, {
        fill: on ? ORANGE_FILL : isTotal ? '#f3f4f6' : '#ffffff',
        stroke: on ? ORANGE : '#9ca3af',
        width: on ? 3 : 1,
      });
      body += text(labelW + cellW * c + cellW / 2, y + cellH / 2 + 6, grouped(value), {
        size: 16,
        weight: isTotal ? 'normal' : 'bold',
      });
    });
  });
  return wrap(width, height, body);
};

/**
 * Confusion matrix for one positive class. Right answers are solid green cells, wrong answers
 * dashed orange ones, and each cell names itself.
 */
export const confusion = (
  { tp, fp, fn, tn },
  { title = '', positive = 'Positive', negative = 'Negative', width = 600 } = {},
) => {
  const top = (title ? 48 : 14) + 52;
  const left = 128;
  const cellW = (width - left - 16) / 2;
  const cellH = 96;
  const height = top + cellH * 2 + 16;
  let body = title ? text(width / 2, 28, title, { size: 16, weight: 'bold' }) : '';
  body += text(left + cellW, top - 34, 'Predicted', { size: 13, fill: MUTED });
  body +=
    text(left + cellW / 2, top - 12, positive, { size: 14, weight: 'bold' }) +
    text(left + cellW * 1.5, top - 12, negative, { size: 14, weight: 'bold' });
  body += text(16, top + cellH, 'Actual', { size: 13, fill: MUTED, rotate: -90 });
  body += text(left - 10, top + cellH / 2 + 5, positive, { size: 14, weight: 'bold', anchor: 'end' });
  body += text(left - 10, top + cellH * 1.5 + 5, negative, { size: 14, weight: 'bold', anchor: 'end' });
  const cells = [
    [0, 0, tp, 'True positive', true],
    [1, 0, fn, 'False negative', false],
    [0, 1, fp, 'False positive', false],
    [1, 1, tn, 'True negative', true],
  ];
  cells.forEach(([c, r, value, name, right]) => {
    const x = left + cellW * c;
    const y = top + cellH * r;
    body += box(x + 4, y + 4, cellW - 8, cellH - 8, {
      fill: right ? GREEN_FILL : ORANGE_FILL,
      stroke: right ? GREEN : ORANGE,
      width: 2.5,
      dash: right ? '' : '8 5',
      rx: 6,
    });
    body += text(x + cellW / 2, y + cellH / 2 + 2, fmt(value), { size: 26, weight: 'bold' });
    body += text(x + cellW / 2, y + cellH / 2 + 26, name, { size: 13 });
  });
  return wrap(width, height, body);
};

/**
 * The points of a ROC or precision–recall curve from `scored` = [[score, isPositive], ...], one per
 * distinct threshold, highest first. Each point: { threshold, tp, fp, fn, tn, tpr, fpr, precision }.
 */
export const thresholdPoints = (scored) => {
  const positives = scored.filter((s) => s[1]).length;
  const negatives = scored.length - positives;
  return [...new Set(scored.map((s) => s[0]))]
    .sort((a, b) => b - a)
    .map((threshold) => {
      const flagged = scored.filter((s) => s[0] >= threshold);
      const tp = flagged.filter((s) => s[1]).length;
      const fp = flagged.length - tp;
      return {
        threshold,
        tp,
        fp,
        fn: positives - tp,
        tn: negatives - fp,
        tpr: tp / positives,
        fpr: fp / negatives,
        precision: tp / flagged.length,
      };
    });
};

/** Area under the ROC curve by the trapezium rule over `thresholdPoints`. */
export const auc = (scored) => {
  const path = [{ fpr: 0, tpr: 0 }, ...thresholdPoints(scored), { fpr: 1, tpr: 1 }];
  return sum(path.slice(1).map((p, i) => ((p.fpr - path[i].fpr) * (p.tpr + path[i].tpr)) / 2));
};

/**
 * ROC curve (`kind: 'roc'`) or precision–recall curve (`kind: 'pr'`) of `scored` = [[score, isPositive], ...].
 * `at` is a threshold to mark on the curve. The ROC plot carries the chance diagonal and prints the AUC.
 */
export const rocCurve = (scored, { kind = 'roc', title = '', at, width = 520, height = 460 } = {}) => {
  const points = thresholdPoints(scored);
  const isRoc = kind === 'roc';
  const f = frame({
    width,
    height,
    title,
    x: [0, 1],
    y: [0, 1],
    xLabel: isRoc ? 'False positive rate' : 'Recall',
    yLabel: isRoc ? 'True positive rate (recall)' : 'Precision',
    xTicks: [0, 0.2, 0.4, 0.6, 0.8, 1],
    yTicks: [0, 0.2, 0.4, 0.6, 0.8, 1],
  });
  let body = f.body;
  const path = isRoc ? [[0, 0], ...points.map((p) => [p.fpr, p.tpr]), [1, 1]] : points.map((p) => [p.tpr, p.precision]);
  if (isRoc) {
    body += seg(f.px(0), f.py(0), f.px(1), f.py(1), { stroke: MUTED, width: 1.5, dash: '6 4' });
    body += text(f.px(0.62), f.py(0.5), 'guessing', { size: 13, fill: MUTED, anchor: 'start' });
    body += text(f.px(0.97), f.py(0.06), `AUC = ${fmt(auc(scored))}`, { size: 15, weight: 'bold', anchor: 'end' });
  }
  body += poly(
    path.map(([vx, vy]) => [f.px(vx), f.py(vy)]),
    { stroke: BLUE, width: 3 },
  );
  path.forEach(([vx, vy]) => (body += dot(f.px(vx), f.py(vy), 3.5, { fill: BLUE })));
  if (at !== undefined) {
    const p = points.find((point) => point.threshold === at);
    if (p) {
      const [vx, vy] = isRoc ? [p.fpr, p.tpr] : [p.tpr, p.precision];
      body += `<circle cx="${r2(f.px(vx))}" cy="${r2(f.py(vy))}" r="10" fill="none" stroke="${ORANGE}" stroke-width="3"/>`;
      body += text(f.px(vx) + (vx > 0.6 ? -14 : 16), f.py(vy) + 28, `threshold ${fmt(at)}`, {
        size: 13,
        weight: 'bold',
        fill: ORANGE,
        anchor: vx > 0.6 ? 'end' : 'start',
        halo: true,
      });
    }
  }
  return wrap(width, height, body);
};

/**
 * Markov chain: `states` are names placed on a circle, `edges` = [[from, to, probability], ...]
 * by name. An edge from a state to itself is drawn as a loop on the outside.
 */
export const markov = (states, edges, { title = '', width = 560, height = states.length === 2 ? 230 : 410 } = {}) => {
  const top = title ? 44 : 10;
  const cx = width / 2;
  const cy = top + (height - top) / 2 + (states.length === 2 ? 22 : states.length === 3 ? 30 : 0);
  const nodeR = 38;
  const ring = states.length === 2 ? 130 : Math.min(width, height - top) / 2 - nodeR - 20;
  const at = Object.fromEntries(
    states.map((name, i) => {
      const angle = states.length === 2 ? Math.PI * (1 - i) : -Math.PI / 2 + (2 * Math.PI * i) / states.length;
      return [name, { x: cx + ring * Math.cos(angle), y: cy + ring * Math.sin(angle), angle }];
    }),
  );
  let body = title ? text(width / 2, 28, title, { size: 16, weight: 'bold' }) : '';
  let labelsOut = '';
  edges.forEach(([from, to, p]) => {
    const a = at[from];
    const b = at[to];
    if (from === to) {
      // A loop sits on the side facing away from the centre.
      const out = states.length === 2 ? -Math.PI / 2 : a.angle;
      const lx = a.x + (nodeR + 20) * Math.cos(out);
      const ly = a.y + (nodeR + 20) * Math.sin(out);
      const start = [a.x + nodeR * Math.cos(out - 0.5), a.y + nodeR * Math.sin(out - 0.5)];
      const end = [a.x + nodeR * Math.cos(out + 0.5), a.y + nodeR * Math.sin(out + 0.5)];
      const c1 = [lx + 26 * Math.cos(out - 1.1), ly + 26 * Math.sin(out - 1.1)];
      const c2 = [lx + 26 * Math.cos(out + 1.1), ly + 26 * Math.sin(out + 1.1)];
      body += `<path d="M ${r2(start[0])} ${r2(start[1])} C ${r2(c1[0])} ${r2(c1[1])} ${r2(c2[0])} ${r2(c2[1])} ${r2(end[0])} ${r2(end[1])}" fill="none" stroke="${INK}" stroke-width="2"/>`;
      body += arrowHead(end[0], end[1], Math.atan2(end[1] - c2[1], end[0] - c2[0]));
      labelsOut += text(a.x + (nodeR + 52) * Math.cos(out), a.y + (nodeR + 52) * Math.sin(out) + 5, p, {
        size: 14,
        weight: 'bold',
        fill: BLUE,
      });
      return;
    }
    // Each direction bows to its own side, so a pair of opposite edges never overlap.
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const bow = 34;
    const ctrl = [(a.x + b.x) / 2 - (dy / length) * bow, (a.y + b.y) / 2 + (dx / length) * bow];
    const toward = (p0, p1) => Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    const startAngle = toward([a.x, a.y], ctrl);
    const endAngle = toward(ctrl, [b.x, b.y]);
    const start = [a.x + nodeR * Math.cos(startAngle), a.y + nodeR * Math.sin(startAngle)];
    const end = [b.x - nodeR * Math.cos(endAngle), b.y - nodeR * Math.sin(endAngle)];
    body += `<path d="M ${r2(start[0])} ${r2(start[1])} Q ${r2(ctrl[0])} ${r2(ctrl[1])} ${r2(end[0])} ${r2(end[1])}" fill="none" stroke="${INK}" stroke-width="2"/>`;
    body += arrowHead(end[0], end[1], endAngle);
    // The label sits on the curve itself, a little nearer its start, so two edges never share a spot.
    const t = 0.42;
    const on = [0, 1].map((i) => (1 - t) ** 2 * start[i] + 2 * t * (1 - t) * ctrl[i] + t * t * end[i]);
    labelsOut += text(on[0], on[1] + 5, p, { size: 14, weight: 'bold', fill: BLUE, halo: true });
  });
  states.forEach((name) => {
    body += `<circle cx="${r2(at[name].x)}" cy="${r2(at[name].y)}" r="${nodeR}" fill="${BLUE_FILL}" stroke="${BLUE}" stroke-width="2.5"/>`;
    body += text(at[name].x, at[name].y + 5, name, { size: name.length > 7 ? 12 : 14, weight: 'bold' });
  });
  return wrap(width, height, body + labelsOut);
};

/* ------------------------------------------------------------------ inference */

/**
 * A stack of confidence intervals against the true value: `list` = [[low, high], ...]. An interval
 * that misses `truth` is dashed, orange and marked ✕, so the misses can be counted.
 */
export const intervals = (
  list,
  { truth, title = '', xLabel = '', truthLabel = 'true value', domain, width = WIDTH } = {},
) => {
  const x = domain ?? niceDomain(Math.min(...list.map((i) => i[0]), truth), Math.max(...list.map((i) => i[1]), truth));
  const rowH = list.length > 25 ? 11 : 16;
  const height = (title ? 48 : 22) + 26 + rowH * list.length + (xLabel ? 62 : 40);
  const f = frame({ width, height, title, xLabel, x, y: null, right: 40 });
  let body = f.body + seg(f.px(truth), f.top + 18, f.px(truth), f.baseY, { stroke: INK, width: 2 });
  body += text(f.px(truth), f.top + 10, truthLabel, { size: 13, weight: 'bold' });
  list.forEach(([lo, hi], index) => {
    const y = f.top + 30 + rowH * index + rowH / 2;
    const miss = truth < lo || truth > hi;
    body += seg(f.px(lo), y, f.px(hi), y, {
      stroke: miss ? ORANGE : BLUE,
      width: miss ? 3 : 2.5,
      dash: miss ? '6 3' : '',
    });
    body += dot(f.px((lo + hi) / 2), y, 3, { fill: miss ? ORANGE : BLUE });
    if (miss) body += text(f.left + f.plotW + 20, y + 5, '✕', { size: 14, weight: 'bold', fill: ORANGE });
  });
  return wrap(width, height, body);
};

/**
 * Each value's distance from a centre, one row per value: a bar from the centre to the value with
 * its signed distance written on it. Values above are solid, values below dashed.
 */
export const deviations = (
  values,
  { centre, centreLabel = 'mean', title = '', xLabel = '', domain, width = WIDTH } = {},
) => {
  const mid = centre ?? mean(values);
  const x = domain ?? niceDomain(Math.min(...values, mid), Math.max(...values, mid));
  const rowH = 30;
  const height = (title ? 48 : 22) + 22 + rowH * values.length + (xLabel ? 62 : 40);
  const f = frame({ width, height, title, xLabel, x, y: null, right: 28 });
  let body = f.body + seg(f.px(mid), f.top + 14, f.px(mid), f.baseY, { stroke: INK, width: 2 });
  body += text(f.px(mid), f.top + 8, `${centreLabel} ${fmt(mid)}`, { size: 13, weight: 'bold' });
  values.forEach((value, index) => {
    const y = f.top + 30 + rowH * index + rowH / 2 - 6;
    const gap = value - mid;
    const color = gap >= 0 ? BLUE : ORANGE;
    if (gap) body += seg(f.px(mid), y, f.px(value), y, { stroke: color, width: 5, dash: gap > 0 ? '' : '7 4' });
    body += dot(f.px(value), y, 7, { fill: color });
    const label = gap ? `${gap > 0 ? '+' : '−'}${fmt(Math.abs(gap))}` : '0';
    body += text(f.px(value) + (gap >= 0 ? 14 : -14), y + 5, label, {
      size: 14,
      weight: 'bold',
      anchor: gap >= 0 ? 'start' : 'end',
    });
  });
  return wrap(width, height, body);
};
