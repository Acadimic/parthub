import type { AnswerableKind, AttemptAnswer, IProblem, IRichTextNode } from '../interfaces';
import { CHECK_NODE, CHECK_OPTION_NODE, CHECK_PROMPT_NODE } from './activity.util';
import { gradeProblem, parseProblem, PROBLEM_NODE } from './problem/format.util';
import { docToPlainText } from './rich-text-plain.util';

/** A block in a lesson that can be answered, and so recorded. */
export interface IAnswerableBlock {
  /** Stable while the question is unchanged; see `listAnswerableBlocks`. */
  id: string;
  kind: AnswerableKind;
  /** The skill it practises, or `''` when the author named none. */
  skill: string;
  node: IRichTextNode;
}

/** FNV-1a, 32 bits, in base 36: short, stable across runtimes, and enough for one lesson's blocks. */
const hash = (text: string): string => {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return (value >>> 0).toString(36);
};

const checkOptions = (node: IRichTextNode): IRichTextNode[] =>
  (node.content ?? []).filter((child) => child.type === CHECK_OPTION_NODE);

const problemOf = (node: IRichTextNode): IProblem | null => {
  const parsed = parseProblem(String(node.attrs?.spec ?? ''));
  return parsed.isValid ? parsed.problem : null;
};

/** What identifies a block: its question, not its place, so an edit elsewhere keeps its records. */
const fingerprint = (node: IRichTextNode): string => {
  if (node.type === CHECK_NODE) {
    const prompt = (node.content ?? []).find((child) => child.type === CHECK_PROMPT_NODE) ?? null;
    return [docToPlainText(prompt), ...checkOptions(node).map((option) => docToPlainText(option))].join('|');
  }
  const problem = problemOf(node);
  return problem ? `${problem.kind}|${problem.prompt}|${problem.answer}` : String(node.attrs?.spec ?? '');
};

const skillOf = (node: IRichTextNode): string => {
  if (node.type === CHECK_NODE) return typeof node.attrs?.skill === 'string' ? node.attrs.skill : '';
  return problemOf(node)?.skill ?? '';
};

/**
 * Every answerable block in a document, in reading order. A block's id is a hash of its question
 * and options, so it survives edits to the rest of the lesson, and changes when the question
 * itself does — which is right, because then it is a different question. The same question twice
 * in one lesson gets `#2`, `#3` in order.
 */
export const listAnswerableBlocks = (doc: IRichTextNode | null): IAnswerableBlock[] => {
  const blocks: IAnswerableBlock[] = [];
  const seen = new Map<string, number>();
  const walk = (node: IRichTextNode) => {
    if (node.type === CHECK_NODE || node.type === PROBLEM_NODE) {
      const kind: AnswerableKind = node.type === CHECK_NODE ? 'check' : 'problem';
      const base = `${kind}-${hash(fingerprint(node))}`;
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      blocks.push({ id: count > 1 ? `${base}#${count}` : base, kind, skill: skillOf(node), node });
      return;
    }
    (node.content ?? []).forEach(walk);
  };
  if (doc) walk(doc);
  return blocks;
};

/** Whether the values are the problem's own parameters, each a whole number inside its range. */
const isInRange = (problem: IProblem, values: Record<string, number>): boolean => {
  const params = problem.params ?? {};
  const names = Object.keys(params);
  return (
    names.length === Object.keys(values).length &&
    names.every((name) => {
      const value = values[name];
      const [low, high] = params[name];
      return Number.isInteger(value) && value >= low && value <= high;
    })
  );
};

/**
 * Grades one answer to one block, or null when the answer does not fit the block (an option that
 * is not there, values outside the ranges). The server grades with this, never with what the
 * client says, so a stored mark cannot be made up.
 */
export const gradeAnswer = (block: IAnswerableBlock, answer: AttemptAnswer): boolean | null => {
  if (block.kind !== answer.kind) return null;
  if (answer.kind === 'check') {
    const option = checkOptions(block.node)[answer.option];
    return option ? option.attrs?.correct === true : null;
  }
  const problem = problemOf(block.node);
  if (!problem || !isInRange(problem, answer.values)) return null;
  return gradeProblem(problem, answer.values, answer.response).isCorrect;
};
