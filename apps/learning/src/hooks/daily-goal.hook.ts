import { StorageKey } from '@enums';
import { useEffect, useState } from 'react';

/** Lessons a day a learner can aim for (LEARN_BY_DOING §8). */
export const DAILY_GOALS = [1, 2, 3, 5] as const;
const DEFAULT_GOAL = 2;

const readGoal = (): number => {
  try {
    const stored = Number(localStorage.getItem(StorageKey.DAILY_GOAL));
    return (DAILY_GOALS as readonly number[]).includes(stored) ? stored : DEFAULT_GOAL;
  } catch {
    return DEFAULT_GOAL;
  }
};

/**
 * The learner's daily goal in lessons. Kept on the device for now: a private window or another
 * device starts from the default, which is a convenience lost, not progress.
 */
export const useDailyGoal = () => {
  const [goal, setGoal] = useState(DEFAULT_GOAL);
  useEffect(() => setGoal(readGoal()), []);
  const change = (next: number) => {
    setGoal(next);
    try {
      localStorage.setItem(StorageKey.DAILY_GOAL, String(next));
    } catch {
      // Storage refused (a private window): the goal lasts this visit.
    }
  };
  return { goal, setGoal: change };
};
