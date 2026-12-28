/** The answerable blocks in a lesson: a quick check, and a problem. */
export type AnswerableKind = 'check' | 'problem';

/**
 * One answer to one block, as sent. A check is answered by tapping an option; a problem by a
 * response for the parameter values the learner was shown.
 */
export type AttemptAnswer =
  { kind: 'check'; option: number } | { kind: 'problem'; values: Record<string, number>; response: string };

/** Where a learner stands on a skill, from their recent first tries (`mastery.util.ts`). */
export type MasteryLevel = 'new' | 'learning' | 'practised' | 'mastered';

/** What mastery is computed from: one graded first try. */
export interface IMasteryEvidence {
  isCorrect: boolean;
  hintUsed: boolean;
}

export interface ISkillMastery {
  skill: string;
  level: MasteryLevel;
  /** 0 to 1, weighted to the most recent tries. */
  score: number;
  /** First tries counted. */
  evidence: number;
}
