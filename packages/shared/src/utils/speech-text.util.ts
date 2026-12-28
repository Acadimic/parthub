import type { IRichTextNode } from '../interfaces/rich-text.interface';
import {
  CHECK_NODE,
  CHECK_OPTION_NODE,
  CHECK_PROMPT_NODE,
  REVEAL_NODE,
  REVEAL_PROMPT_NODE,
  CHECK_WHY_NODE,
  CONCEPT_NODE,
} from './activity.util';
import { IMAGE_NODE } from './rich-text-image.util';
import { PROBLEM_NODE, problemTextOf, fillProblemText, firstProblemValues, parseProblem } from './problem/format.util';
import { SCENE3D_NODE, sceneTitleOf } from './scene/format.util';

/** Commands read as words. Anything not listed reads as its name without the backslash. */
const LATEX_WORDS: Record<string, string> = {
  times: ' times ',
  cdot: ' times ',
  div: ' divided by ',
  pm: ' plus or minus ',
  le: ' is at most ',
  leq: ' is at most ',
  ge: ' is at least ',
  geq: ' is at least ',
  ne: ' is not equal to ',
  neq: ' is not equal to ',
  approx: ' is about ',
  to: ' to ',
  rightarrow: ' gives ',
  infty: ' infinity ',
  degree: ' degrees ',
  circ: ' degrees ',
  percent: ' percent ',
  '%': ' percent ',
  ldots: ' and so on ',
  cdots: ' and so on ',
  int: ' the integral of ',
  sum: ' the sum of ',
  lim: ' the limit ',
  log: ' log ',
  ln: ' natural log ',
  sin: ' sine ',
  cos: ' cosine ',
  tan: ' tangent ',
};

/** Reads one `{…}` group from `at` (which must be `{`); returns its inner text and where it ends. */
const readGroup = (source: string, at: number): { inner: string; end: number } => {
  if (source[at] !== '{') {
    // A bare argument: `\frac12`, `x^2`.
    return { inner: source[at] ?? '', end: at + 1 };
  }
  let depth = 0;
  for (let index = at; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') depth -= 1;
    if (depth === 0) return { inner: source.slice(at + 1, index), end: index + 1 };
  }
  return { inner: source.slice(at + 1), end: source.length };
};

const POWER_WORDS: Record<string, string> = { '2': ' squared', '3': ' cubed' };

const SYMBOL_WORDS: Record<string, string> = {
  '=': ' equals ',
  '+': ' plus ',
  '-': ' minus ',
  '<': ' is less than ',
  '>': ' is greater than ',
  '/': ' over ',
  '*': ' times ',
  '{': ' ',
  '}': ' ',
};

/** What one step read, and where reading resumes. */
interface ISpoken {
  text: string;
  end: number;
}

type CommandReader = (latex: string, at: number) => ISpoken;

const fraction: CommandReader = (latex, at) => {
  const top = readGroup(latex, at);
  const bottom = readGroup(latex, top.end);
  return { text: ` ${latexToSpeech(top.inner)} over ${latexToSpeech(bottom.inner)} `, end: bottom.end };
};

const asIs: CommandReader = (latex, at) => {
  const arg = readGroup(latex, at);
  return { text: ` ${arg.inner} `, end: arg.end };
};

/** Commands that take arguments; the rest read as a word from `LATEX_WORDS`. */
const COMMAND_READERS: Record<string, CommandReader> = {
  frac: fraction,
  dfrac: fraction,
  tfrac: fraction,
  sqrt: (latex, at) => {
    const arg = readGroup(latex, at);
    return { text: ` the square root of ${latexToSpeech(arg.inner)} `, end: arg.end };
  },
  text: asIs,
  mathrm: asIs,
  mathbf: asIs,
  operatorname: asIs,
};

const SILENT_COMMANDS = new Set(['left', 'right', ',', ' ', ';', '!']);

const readCommand = (latex: string, at: number): ISpoken => {
  const name = /^\\([a-zA-Z]+|.)/.exec(latex.slice(at))?.[1] ?? '';
  const after = at + name.length + 1;
  const reader = COMMAND_READERS[name];
  if (reader) return reader(latex, after);
  if (SILENT_COMMANDS.has(name)) return { text: '', end: after };
  return { text: LATEX_WORDS[name] ?? ` ${name} `, end: after };
};

const readScript = (latex: string, at: number): ISpoken => {
  const arg = readGroup(latex, at + 1);
  if (latex[at] === '_') return { text: ` sub ${latexToSpeech(arg.inner)} `, end: arg.end };
  return { text: POWER_WORDS[arg.inner.trim()] ?? ` to the power ${latexToSpeech(arg.inner)} `, end: arg.end };
};

/**
 * An equation as a sentence a voice can say: `\\frac{3}{4}` → "3 over 4", `x^2` → "x squared",
 * `\\sqrt{x}` → "the square root of x". Not a full MathSpeak; enough for school maths read aloud.
 */
export const latexToSpeech = (latex: string): string => {
  let out = '';
  let index = 0;
  while (index < latex.length) {
    const char = latex[index];
    let step: ISpoken = { text: SYMBOL_WORDS[char] ?? char, end: index + 1 };
    if (char === '\\') step = readCommand(latex, index);
    else if (char === '^' || char === '_') step = readScript(latex, index);
    out += step.text;
    index = step.end;
  }
  return out.replace(/\s+/g, ' ').trim();
};

/** One block's inline text with every equation spoken. */
const inlineSpeech = (node: IRichTextNode): string => {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'inlineMath' || node.type === 'blockMath') {
    return ` ${latexToSpeech(String(node.attrs?.latex ?? ''))} `;
  }
  if (node.type === 'hardBreak') return ' ';
  return (node.content ?? []).map(inlineSpeech).join('');
};

const tidy = (text: string): string => text.replace(/\s+/g, ' ').trim();

const LETTERS = 'ABCDEFGH';

/** A problem's prompt as first shown, its `$…$` equations as words. */
const problemSpeech = (node: IRichTextNode): string => {
  const parsed = parseProblem(String(node.attrs?.spec ?? ''));
  const prompt = parsed.isValid
    ? fillProblemText(parsed.problem.prompt, firstProblemValues(parsed.problem))
    : problemTextOf(node.attrs?.spec);
  return prompt.replace(/\$([^$]+)\$/g, (_whole, latex: string) => latexToSpeech(latex));
};

const partsOf = (node: IRichTextNode, type: string): IRichTextNode[] =>
  (node.content ?? []).filter((child) => child.type === type);

type LineReader = (node: IRichTextNode, read: (nodes: IRichTextNode[]) => string[]) => string[];

const inline: LineReader = (node) => [inlineSpeech(node)];

/**
 * How each block reads. A block not listed reads its children; one that maps to nothing is silent.
 * What would give an answer away — a check's "why", a reveal's answer — is never read.
 */
const LINE_READERS: Record<string, LineReader> = {
  paragraph: inline,
  heading: inline,
  blockMath: inline,
  codeBlock: () => ['Here is some code.'],
  [IMAGE_NODE]: (node) => (node.attrs?.alt ? [`Picture: ${String(node.attrs.alt)}`] : []),
  [SCENE3D_NODE]: (node) => [`A 3D model: ${sceneTitleOf(node.attrs?.spec)}`],
  [PROBLEM_NODE]: (node) => [problemSpeech(node)],
  [CHECK_NODE]: (node, read) => [
    ...read(partsOf(node, CHECK_PROMPT_NODE)),
    ...partsOf(node, CHECK_OPTION_NODE).map(
      (option, index) => `${LETTERS[index] ?? index + 1}: ${inlineSpeech(option)}`,
    ),
  ],
  [REVEAL_NODE]: (node, read) => read(partsOf(node, REVEAL_PROMPT_NODE)),
  [CONCEPT_NODE]: (node, read) => [String(node.attrs?.title ?? ''), ...read(node.content ?? [])],
  [CHECK_WHY_NODE]: () => [],
};

/**
 * A screen of a lesson as the lines a voice reads, in order: one line per block, so a player can
 * show which one is being read. Code is announced, not spelt out.
 */
export const speechLinesOf = (nodes: readonly IRichTextNode[]): string[] => {
  const read = (list: readonly IRichTextNode[]): string[] =>
    list.flatMap((node) => {
      const reader = LINE_READERS[node.type];
      return reader ? reader(node, read) : read(node.content ?? []);
    });
  return read(nodes).map(tidy).filter(Boolean);
};
