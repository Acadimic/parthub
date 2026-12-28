import { type IPlayerQuestion } from '@repo/ui/content';
import { useMemo, useReducer, useRef } from 'react';

/**
 * The questions on the screen, in reading order, as the blocks hand them to the player. A block
 * re-sends its question on every render; the player re-renders only when one arrives, leaves, or
 * becomes ready to check, so typing in a problem does not re-render the whole lesson.
 */
export const useScreenQuestions = () => {
  const questions = useRef(new Map<string, IPlayerQuestion>());
  const [version, bump] = useReducer((count: number) => count + 1, 0);

  const registry = useMemo(
    () => ({
      set: (id: string, question: IPlayerQuestion) => {
        const previous = questions.current.get(id);
        questions.current.set(id, question);
        if (previous?.isReady !== question.isReady) bump();
      },
      remove: (id: string) => {
        if (questions.current.delete(id)) bump();
      },
    }),
    [],
  );

  // A Map keeps insertion order, and blocks mount top to bottom, so this is reading order.
  const list = useMemo(() => [...questions.current.entries()].map(([id, question]) => ({ id, question })), [version]);

  /** The latest copy of a question: its closures change on every render of its block. */
  const get = (id: string) => questions.current.get(id);

  return { registry, list, get };
};
