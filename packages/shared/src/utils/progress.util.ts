import type { ISkillMastery, MasteryLevel } from '../interfaces/attempt.interface';

/**
 * XP for what a learner does (LEARN_BY_DOING §8): an answer on its first try earns more when it is
 * right, a retry earns a little, a finished lesson earns a bonus. Worked out from the stored
 * answers and completions, never stored itself, so changing a rule changes every total at once.
 */
export const XP_RULES = { firstTryRight: 10, firstTryWrong: 3, retry: 1, lessonDone: 20 } as const;

/** One thing a learner did, as the summary counts it. */
export type ProgressEvent =
  { kind: 'answer'; at: string; isCorrect: boolean; try: number } | { kind: 'lesson'; at: string };

export const xpOf = (event: ProgressEvent): number => {
  if (event.kind === 'lesson') return XP_RULES.lessonDone;
  if (event.try > 1) return XP_RULES.retry;
  return event.isCorrect ? XP_RULES.firstTryRight : XP_RULES.firstTryWrong;
};

/** `2026-12-28` for an instant, in the learner's timezone; an unknown zone falls back to UTC. */
export const dayKeyIn = (iso: string, timeZone: string): string => {
  const date = new Date(iso);
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
      date,
    );
  } catch {
    return date.toISOString().slice(0, 10);
  }
};

/** The day before a `YYYY-MM-DD` key. */
export const previousDayKey = (key: string): string => {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
};

/** Days in a row with something done, ending today — or yesterday, so a streak lasts until midnight. */
export const currentStreakOf = (activeDays: ReadonlySet<string>, today: string): number => {
  let day = activeDays.has(today) ? today : previousDayKey(today);
  let streak = 0;
  while (activeDays.has(day)) {
    streak += 1;
    day = previousDayKey(day);
  }
  return streak;
};

/** How long after a skill was last practised it comes back for review, by how well it is known. */
export const REVIEW_AFTER_DAYS: Record<MasteryLevel, number> = { new: 0, learning: 1, practised: 3, mastered: 7 };

/** A skill due for review, and where to practise it. */
export interface IDueSkill extends ISkillMastery {
  course: string;
  courseModule: string;
  material: string;
  /** When it was last practised (ISO). */
  lastAt: string;
}

/** The learner's day, for home and the end of a lesson. */
export interface IProgressSummary {
  today: string;
  streak: number;
  xpToday: number;
  xpTotal: number;
  lessonsToday: number;
  answersToday: number;
  /** The last seven days, oldest first, with what was earned on each. */
  week: { day: string; xp: number }[];
  dueSkills: IDueSkill[];
}

/** Calendar days from one `YYYY-MM-DD` key to another: practised last night is one day ago this morning. */
export const daysBetweenKeys = (fromKey: string, toKey: string): number =>
  Math.round((Date.parse(`${toKey}T12:00:00Z`) - Date.parse(`${fromKey}T12:00:00Z`)) / 86_400_000);
