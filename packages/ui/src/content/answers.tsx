import type { AttemptAnswer, IRichTextNode } from '@repo/shared/interfaces';
import { listAnswerableBlocks } from '@repo/shared/utils';
import { createContext, type ReactNode, useContext, useMemo } from 'react';

/** One try at one block, as a block reports it. The host decides whether and where it is stored. */
export interface IAnswerEvent {
  blockId: string;
  answer: AttemptAnswer;
  /** 1 for the first try since the block was shown (or given new numbers). */
  try: number;
  hintUsed: boolean;
  timeMs: number;
  /** As graded on the device, for the host's own display; the server grades again. */
  isCorrect: boolean;
}

interface IAnswerContext {
  report: (event: IAnswerEvent) => void;
  /** Ids from the whole lesson, so a block shown on one page has the id the server computes. */
  ids: WeakMap<IRichTextNode, string>;
}

const AnswerContext = createContext<IAnswerContext>({ report: () => undefined, ids: new WeakMap() });

interface IAnswerReporterProps {
  /** The whole lesson, not the page on screen: a repeated question's `#2` depends on what came before. */
  doc: IRichTextNode | null;
  onAnswer: (event: IAnswerEvent) => void;
  children: ReactNode;
}

/**
 * Lets the blocks inside report each answer. Without it, as in the editor's preview or a print,
 * answering still works and nothing is reported.
 */
export const AnswerReporter = ({ doc, onAnswer, children }: IAnswerReporterProps) => {
  const ids = useMemo(() => {
    const map = new WeakMap<IRichTextNode, string>();
    listAnswerableBlocks(doc).forEach((block) => map.set(block.node, block.id));
    return map;
  }, [doc]);
  const value = useMemo(() => ({ report: onAnswer, ids }), [onAnswer, ids]);
  return <AnswerContext.Provider value={value}>{children}</AnswerContext.Provider>;
};

/** The block's id and the reporter. A node outside the reporter's lesson gets the id it would have alone. */
export const useAnswerable = (node: IRichTextNode) => {
  const { report, ids } = useContext(AnswerContext);
  const blockId = useMemo(
    () => ids.get(node) ?? listAnswerableBlocks({ type: 'doc', content: [node] })[0]?.id ?? '',
    [ids, node],
  );
  return { blockId, report };
};
