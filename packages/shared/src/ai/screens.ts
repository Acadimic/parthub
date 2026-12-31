import type { IProblem, IRichTextNode } from '../interfaces';
import {
  CHECK_OPTION_NODE,
  CHECK_PROMPT_NODE,
  CONCEPT_NODE,
  docToPlainText,
  evaluateProblemExpression,
  listAnswerableBlocks,
  parseProblem,
  PROBLEM_NODE,
  richTextFromMarkdown,
} from '../utils';
import type { IAiIssue } from './common';

/**
 * The lesson as screens (`.claude/plans/BRILLIANT_COURSES.md` §4a, `LESSON_DESIGN.md` §1): each
 * `##` topic is one screen of the lesson player, and nearly every screen asks the learner to do
 * something. These are the limits the checks below hold a reply to.
 */
export const SCREEN_LIMITS = {
  minScreens: 6,
  maxScreens: 15,
  /** Prose outside the blocks on one screen, in words. */
  maxScreenWords: 45,
  /** Screens with nothing to answer (Idea screens). */
  maxIdeaScreens: 4,
  /** Parameter combinations tried per problem before sampling. */
  maxCombinations: 2000,
} as const;

/** Wording that asks for several answers: a check is solved by one right pick, so it cannot. */
const PICK_ALL = /\b(every|all that|pick all|select all|tick all|choose all|which ones)\b/i;

interface IScreen {
  title: string;
  nodes: IRichTextNode[];
}

const screensOf = (doc: IRichTextNode): IScreen[] => {
  const screens: IScreen[] = [];
  for (const node of doc.content ?? []) {
    if (node.type === 'heading' && node.attrs?.level === 2) screens.push({ title: docToPlainText(node), nodes: [] });
    else if (screens.length) screens[screens.length - 1].nodes.push(node);
  }
  return screens;
};

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** Every combination of parameter values, sampled evenly past the limit. */
const combinations = (params: IProblem['params']): Record<string, number>[] => {
  let list: Record<string, number>[] = [{}];
  for (const [name, [low, high]] of Object.entries(params ?? {})) {
    const next: Record<string, number>[] = [];
    for (const values of list) for (let value = low; value <= high; value += 1) next.push({ ...values, [name]: value });
    const step = Math.ceil(next.length / SCREEN_LIMITS.maxCombinations);
    list = step > 1 ? next.filter((_unused, index) => index % step === 0) : next;
  }
  return list;
};

/** A problem's answer must compute, and stay on its line, for every value its parameters can take. */
const checkProblemValues = (problem: IProblem, where: string, issues: IAiIssue[], path: string) => {
  for (const values of combinations(problem.params)) {
    const answer = evaluateProblemExpression(problem.answer, values);
    const shown = JSON.stringify(values);
    if (answer === null && problem.kind === 'input' && !problem.accept) {
      issues.push({
        level: 'error',
        path,
        message: `${where}: the answer "${problem.answer}" does not compute for ${shown}.`,
      });
      return;
    }
    if (problem.kind === 'numberline' && answer !== null && (answer < problem.from || answer > problem.to)) {
      issues.push({
        level: 'error',
        path,
        message: `${where}: the answer ${answer} is off the number line for ${shown}.`,
      });
      return;
    }
    const clash = (problem.mistakes ?? []).find((mistake) => {
      const wrong = evaluateProblemExpression(mistake.answer, values);
      return wrong !== null && answer !== null && Math.abs(wrong - answer) < 1e-9;
    });
    if (clash) {
      issues.push({
        level: 'warning',
        path,
        message: `${where}: the mistake "${clash.answer}" equals the right answer for ${shown}; narrow the ranges or drop the note.`,
      });
      return;
    }
  }
};

const checkQuestion = (
  block: ReturnType<typeof listAnswerableBlocks>[number],
  where: string,
  path: string,
  issues: IAiIssue[],
) => {
  if (!block.skill) issues.push({ level: 'warning', path, message: `${where}: the question has no skill tag.` });
  if (block.kind === 'problem') {
    const parsed = parseProblem(String(block.node.attrs?.spec ?? ''));
    if (parsed.isValid) checkProblemValues(parsed.problem, where, issues, path);
    return;
  }
  const options = (block.node.content ?? []).filter((child) => child.type === CHECK_OPTION_NODE);
  const prompt = docToPlainText((block.node.content ?? []).find((child) => child.type === CHECK_PROMPT_NODE) ?? null);
  const rights = options.filter((option) => option.attrs?.correct === true).length;
  if (rights > 1 && PICK_ALL.test(prompt)) {
    issues.push({
      level: 'error',
      path,
      message: `${where}: a "pick all" check. One right pick solves a check, so ask a question with one right answer.`,
    });
  }
  if (options.some((option) => option.attrs?.correct !== true && !option.attrs?.feedback)) {
    issues.push({
      level: 'warning',
      path,
      message: `${where}: a wrong option has no " :: " note saying what it shows.`,
    });
  }
};

/** A ```problem fence that did not parse stays a code block; say why, since the learner would see JSON. */
const checkFences = (nodes: IRichTextNode[], where: string, path: string, issues: IAiIssue[]) => {
  for (const node of nodes) {
    if (node.type !== 'codeBlock' || node.attrs?.language !== PROBLEM_NODE) continue;
    const parsed = parseProblem(docToPlainText(node));
    const reason = parsed.isValid ? '' : parsed.errors.join(' ');
    issues.push({ level: 'error', path, message: `${where}: a \`\`\`problem fence did not parse: ${reason}` });
  }
};

const checkScreen = (screen: IScreen, index: number, path: string, issues: IAiIssue[]): boolean => {
  const where = `Screen ${index + 1} "${screen.title}"`;
  checkFences(screen.nodes, where, path, issues);
  const questions = listAnswerableBlocks({ type: 'doc', content: screen.nodes });
  const hasConcept = screen.nodes.some((node) => node.type === CONCEPT_NODE);
  const prose = screen.nodes
    .filter((node) => node.type === 'paragraph')
    .map((node) => docToPlainText(node))
    .join(' ');
  if (questions.length > 1) {
    issues.push({ level: 'warning', path, message: `${where}: ${questions.length} questions; one per screen.` });
  }
  if (!questions.length && !hasConcept) {
    issues.push({ level: 'warning', path, message: `${where}: nothing to answer and no ::: concept.` });
  }
  if (index === 0 && !questions.length) {
    issues.push({ level: 'warning', path, message: `${where}: the first screen should ask before it explains.` });
  }
  if (words(prose) > SCREEN_LIMITS.maxScreenWords) {
    issues.push({
      level: 'warning',
      path,
      message: `${where}: ${words(prose)} words of prose; keep a screen under ${SCREEN_LIMITS.maxScreenWords}.`,
    });
  }
  questions.forEach((block) => checkQuestion(block, where, path, issues));
  return questions.length === 0;
};

/**
 * A lesson as screens: problems parse and compute for every value, no "pick all" checks (errors),
 * and the shape — screen count, one question per screen, ask first, short prose, a Key point to
 * close, skills on questions (warnings, so a lesson that misses the shape still imports).
 */
export const checkLessonScreens = (markdown: string, path: string, issues: IAiIssue[]) => {
  const doc = richTextFromMarkdown(markdown ?? '').doc;
  const screens = screensOf(doc);
  if (screens.length < SCREEN_LIMITS.minScreens || screens.length > SCREEN_LIMITS.maxScreens) {
    issues.push({
      level: 'warning',
      path,
      message: `${screens.length} screens (## topics); a lesson has ${SCREEN_LIMITS.minScreens}–${SCREEN_LIMITS.maxScreens}.`,
    });
  }
  const ideas = screens.filter((screen, index) => checkScreen(screen, index, path, issues)).length;
  if (ideas > SCREEN_LIMITS.maxIdeaScreens) {
    issues.push({
      level: 'warning',
      path,
      message: `${ideas} screens have nothing to answer; at most ${SCREEN_LIMITS.maxIdeaScreens}.`,
    });
  }
  const last = screens[screens.length - 1];
  const closes = last?.nodes.some(
    (node) => node.type === CONCEPT_NODE && /key point/i.test(String(node.attrs?.title ?? '')),
  );
  if (last && !closes) {
    issues.push({ level: 'warning', path, message: 'The last screen has no ::: concept title="Key point".' });
  }
  if (!listAnswerableBlocks(doc).length) {
    issues.push({ level: 'warning', path, message: 'The lesson has no questions at all.' });
  }
};

/** The lesson's shape, for a prompt: what every screen is and how a lesson runs. */
export const SCREEN_RULES = `
A lesson is a run of screens, one at a time, in a full-screen player. Each "##" heading starts a screen. The learner does something on nearly every screen; reading alone is not learning.

- **8 to 12 screens**, about 10 minutes in all. One idea per lesson, two at most.
- **Every screen has exactly one question** (a ::: check or a \`\`\`problem), except an **Idea** screen, which has one ::: concept (and a figure if it helps) instead. At most three Idea screens.
- **At most about 40 words of prose on a screen**, outside its block. Short sentences. A figure does more than a paragraph.
- **Ask first, then explain.** The first screen is a question the lesson will answer, before any explanation. Then: Idea → Try → Practice → … in that rhythm.
- **Practice uses parameters** (\`params\` with {a} in the text) so "New numbers" gives a fresh problem each time.
- **The last screen is a Wrap-up**: ::: concept title="Key point" (one or two lines), then one mixed question.
- Every question carries a \`skill\` tag (a short id such as fractions.compare, the same tag for the same skill across the course), a hint where a nudge helps, and for every wrong option a note on what that answer shows.
`;

/** How to write a problem block, for a prompt (the syntax `parseProblem` accepts). */
export const PROBLEM_RULES = `
A problem is JSON inside a \`\`\`problem fence. Typed answer:

\`\`\`problem
{"kind":"input","skill":"add.like","prompt":"What is $\\\\frac{{a}}{8} + \\\\frac{{b}}{8}$? Write it like 3/8.","params":{"a":[1,3],"b":[1,4]},"answer":"(a+b)/8","hint":"Add the tops; the bottom stays.","why":"Eighths plus eighths are eighths: {a} + {b} of them.","mistakes":[{"answer":"(a+b)/16","why":"You added the bottoms too."}]}
\`\`\`

Number line (step must divide the line evenly, at most 40 ticks):

\`\`\`problem
{"kind":"numberline","skill":"fractions.numberline","prompt":"Place $\\\\frac{2}{5}$ on the line.","from":0,"to":1,"step":0.2,"answer":"2/5","hint":"Cut the line into 5 equal jumps.","why":"Two of the five jumps from 0."}
\`\`\`

Chart with sliders (the learner drags, the chart redraws, and where the first slider is left is the answer):

\`\`\`problem
{"kind":"explore","skill":"sampling.error","chart":"sampling","prompt":"Drag the sample size until the standard error is 2 or less.","fixed":{"mean":70,"sd":10},"sliders":[{"name":"n","label":"Sample size n","from":1,"to":100,"step":1,"start":4}],"answer":"62.5","tolerance":37.5,"hint":"The error is 10 ÷ √n.","why":"10 ÷ √25 = 2, so any sample of 25 or more does it."}
\`\`\`

- Charts and their settings: outlier (x, with "data": the other values), normal (mean, sd, from, to), binomial (n, p, k), bayes (prior, hit, alarm), sampling (mean, sd, n), threshold (t, gap, share), and three that draw at random: flips (draws, p, seed), means (draws, size, seed: sample means from a long-tailed population with mean 10 and SD 10), intervals (draws, size, level, seed: intervals for the mean of a normal population with mean 50 and SD 10). Fitting and updating: likelihood (p, n, k: how likely k heads in n flips are for a coin with chance p), posterior (a, b, n, rate: a Beta(a, b) belief, then n flips of which the share rate are heads), fit (slope, intercept: the learner's line through \"data\" given as x, y pairs), point (x, y: one extra point among \"data\" pairs, which the learner can also drag on the chart; give both as sliders), shuffle (draws, split, seed: reshuffles of \"data\", whose first split values are one group). Model fitting: complexity (degree 1 to 9, seed: a polynomial fitted to 12 training points, with 12 test points; reads out training and test error). A setting is moved by a slider, set in "fixed", or left at its default. One or two sliders; only the first is marked.
- A slider named "draws" shows as a button that draws "step" more each press (its "label" is the button's words, such as "Flip 50 more") and "Start again"; it starts at 0. The run is fixed by "seed", so everyone sees the same draws. Ask the learner to draw at least so many, then ask what they saw on the next screen.
- "answer" is the first slider's right value and "tolerance" widens it into a range: every stop from answer − tolerance to answer + tolerance must be right, and no stop outside it. "start" is never a right answer. No "params". The chart prints its own numbers, so ask for a setting that makes a number true, never for the number itself.
- "params" are whole-number ranges; {a} in prompt, hint, why and notes shows the drawn value; inside \\\\frac write {{a}}. "answer" and every mistake "answer" are arithmetic over the parameters (+ - * / and brackets). Check every combination makes sense: no zero where it means nothing, no result the text rules out, no mistake that equals the answer.
- A typed answer is a number, a decimal or one fraction, compared by value (3/4 and 6/8 both count); for words add "accept": ["…"]. To ask for simplest form, ask for one number or use a check.
- Inside the reply's JSON string the fence's own JSON is escaped like any other text.
`;
