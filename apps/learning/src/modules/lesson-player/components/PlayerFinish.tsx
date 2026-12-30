import { Button } from '@repo/ui/app';
import { cn } from '@repo/ui/lib';
import { FireIcon, LightningIcon, StarIcon } from '@phosphor-icons/react';
import { useDailyGoal } from '@hooks/daily-goal.hook';
import { MASTERY_LABELS, XP_RULES, listAnswerableBlocks, skillLabel, xpOf } from '@repo/shared/utils';
import { type IMaterial, useAttemptStore } from '@stores';
import { useMemo } from 'react';
import { Confetti } from './Confetti';

interface IProps {
  courseId: string;
  material: IMaterial;
  /** When the learner opened the lesson (ms): XP counts what was answered since. */
  startedAt: number;
  /** The next lesson's name, or `''` at the end of the course. */
  nextName: string;
  onNext: () => void;
  onReplay: () => void;
  onReadAll: () => void;
}

const LEVEL_CLASS = {
  new: 'bg-muted text-muted-foreground',
  learning: 'bg-warning/15 text-foreground',
  practised: 'bg-primary/10 text-primary',
  mastered: 'bg-success/15 text-foreground',
} as const;

/**
 * The end of a lesson: how the questions went on the first try, where its skills now stand, and
 * one big way on. Read from every answer the learner has given in this lesson, this visit or before.
 */
export const PlayerFinish = ({ courseId, material, startedAt, nextName, onNext, onReplay, onReadAll }: IProps) => {
  const attemptMap = useAttemptStore((state) => state.attemptMap);
  const mastery = useAttemptStore((state) => state.masteryByCourse[courseId]);
  const summary = useAttemptStore((state) => state.summary);
  const { goal } = useDailyGoal();
  const blocks = useMemo(() => listAnswerableBlocks(material.content?.doc ?? null), [material]);

  const firstTries = useMemo(() => {
    const byBlock = new Map<string, boolean>();
    // Ids begin with their creation time, so sorting by id puts the latest first try last.
    Object.values(attemptMap)
      .filter((row) => row.material === material._id && row.try === 1)
      .sort((a, b) => a._id.localeCompare(b._id))
      .forEach((row) => byBlock.set(row.blockId, row.isCorrect && !row.hintUsed));
    return byBlock;
  }, [attemptMap, material._id]);

  const right = blocks.filter((block) => firstTries.get(block.id)).length;
  // This visit's answers (an id begins with its creation time in seconds) plus the lesson bonus.
  const xp = useMemo(
    () =>
      Object.values(attemptMap)
        .filter((row) => row.material === material._id && parseInt(row._id.slice(0, 8), 16) * 1000 >= startedAt - 1000)
        .reduce<number>(
          (sum, row) => sum + xpOf({ kind: 'answer', at: '', isCorrect: row.isCorrect, try: row.try }),
          XP_RULES.lessonDone,
        ),
    [attemptMap, material._id, startedAt],
  );
  const lessonsToday = summary?.lessonsToday ?? 0;
  const skills = new Set(blocks.map((block) => block.skill).filter(Boolean));
  const lessonMastery = (mastery ?? []).filter((entry) => skills.has(entry.skill));

  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-1 flex-col items-center gap-6 px-6 pb-6 pt-12 text-center">
      <Confetti />
      <span className="flex h-28 w-28 items-center justify-center rounded-full bg-primary/10 text-primary animate-in zoom-in-75 duration-300 motion-reduce:animate-none">
        <StarIcon weight="fill" className="h-16 w-16" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold text-foreground">Lesson complete</h1>
        <p className="text-base text-muted-foreground">{material.name}</p>
      </div>
      <div className="grid w-full grid-cols-3 gap-2">
        <div className="flex flex-col gap-0.5 border border-border bg-card px-2 py-3">
          <span className="text-2xl font-bold text-foreground">
            {blocks.length ? `${right}/${blocks.length}` : '—'}
          </span>
          <span className="text-xs text-muted-foreground">first try</span>
        </div>
        <div className="flex flex-col gap-0.5 border border-border bg-card px-2 py-3">
          <span className="flex items-center justify-center gap-1 text-2xl font-bold text-foreground">
            <LightningIcon weight="fill" className="h-5 w-5 text-warning" />+{xp}
          </span>
          <span className="text-xs text-muted-foreground">XP</span>
        </div>
        <div className="flex flex-col gap-0.5 border border-border bg-card px-2 py-3">
          <span className="flex items-center justify-center gap-1 text-2xl font-bold text-foreground">
            <FireIcon weight="fill" className="h-5 w-5 text-warning" />
            {summary?.streak ?? 1}
          </span>
          <span className="text-xs text-muted-foreground">day streak</span>
        </div>
      </div>
      {/* A lesson played again does not count twice, so there may be nothing new to say. */}
      {lessonsToday ? (
        <p className="text-sm text-muted-foreground">
          {lessonsToday >= goal
            ? `Daily goal met: ${lessonsToday} ${lessonsToday === 1 ? 'lesson' : 'lessons'} today (goal ${goal}).`
            : `${lessonsToday} of ${goal} ${goal === 1 ? 'lesson' : 'lessons'} today.`}
        </p>
      ) : null}
      {lessonMastery.length ? (
        <div className="flex w-full flex-wrap justify-center gap-2">
          {lessonMastery.map((entry) => (
            <span
              key={entry.skill}
              className={cn('rounded-full px-3 py-1.5 text-sm font-semibold', LEVEL_CLASS[entry.level])}
            >
              {skillLabel(entry.skill)} · {MASTERY_LABELS[entry.level]}
            </span>
          ))}
        </div>
      ) : null}
      <div className="mt-auto flex w-full flex-col gap-2">
        {nextName ? (
          <Button isFull className="h-12 text-base" onClick={onNext} autoFocus>
            Next: {nextName}
          </Button>
        ) : null}
        <div className="flex gap-2">
          <Button isSecondary isFull className="h-11" onClick={onReplay}>
            Play again
          </Button>
          <Button isSecondary isFull className="h-11" onClick={onReadAll}>
            Read lesson
          </Button>
        </div>
      </div>
    </div>
  );
};
