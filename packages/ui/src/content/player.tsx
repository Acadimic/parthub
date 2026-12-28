import { createContext, type ReactNode, useContext, useEffect } from 'react';

/** What checking a question found, for the player's feedback sheet. */
export interface IPlayerVerdict {
  isCorrect: boolean;
  /** The explanation: the "why" when right, the note on this mistake when not. */
  body: ReactNode;
}

/**
 * A question on the screen, as the lesson player drives it. The block keeps its own state; these
 * are the moves the player's Check, Try again and Show me buttons make on it.
 */
export interface IPlayerQuestion {
  /** Answered enough to be checked. */
  isReady: boolean;
  check: () => IPlayerVerdict;
  /** Clears the wrong answer so the learner can try again. */
  retry: () => void;
  /** Shows the right answer, and returns its explanation. */
  show: () => ReactNode;
}

interface IPlayerRegistry {
  set: (id: string, question: IPlayerQuestion) => void;
  remove: (id: string) => void;
}

const PlayerContext = createContext<IPlayerRegistry | null>(null);

interface IPlayerScopeProps {
  registry: IPlayerRegistry;
  children: ReactNode;
}

/** Marks content as played in the lesson player: its questions wait for the player's Check. */
export const PlayerScope = ({ registry, children }: IPlayerScopeProps) => (
  <PlayerContext.Provider value={registry}>{children}</PlayerContext.Provider>
);

/**
 * Hands a question to the player when there is one; returns whether there is. Outside the player
 * (the topic reader, the editor, print) the block answers on its own, as before. The question is
 * re-sent on every render so the player always calls the latest closures.
 */
export const usePlayerQuestion = (id: string, question: IPlayerQuestion): boolean => {
  const registry = useContext(PlayerContext);
  useEffect(() => {
    registry?.set(id, question);
  });
  useEffect(() => () => registry?.remove(id), [registry, id]);
  return registry !== null;
};
