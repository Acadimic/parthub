import { cn } from '@repo/ui/lib';
import { type ILessonPage } from '@interfaces';
import { TargetIcon } from '@phosphor-icons/react';
import { listAnswerableBlocks, MASTERY_LABELS, skillLabel } from '@repo/shared/utils';
import { type IMaterial, useAttemptStore } from '@stores';
import { useMemo } from 'react';

interface IProps {
  courseId: string;
  material: IMaterial;
  pages: ILessonPage[];
  onGoToPage: (index: number) => void;
}

const LEVEL_CLASS = {
  new: 'border-border text-muted-foreground',
  learning: 'border-warning text-foreground',
  practised: 'border-primary text-primary',
  mastered: 'border-success text-success',
} as const;

/**
 * How the lesson went, on its last topic: how many questions were right on the first try, where
 * each skill now stands, and a way back to the first one missed. It reads every answer the learner
 * has given here, in this visit and earlier ones.
 */
export const LessonSummary = ({ courseId, material, pages, onGoToPage }: IProps) => {
  const attemptMap = useAttemptStore((state) => state.attemptMap);
  const mastery = useAttemptStore((state) => state.masteryByCourse[courseId]);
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

  if (!blocks.length) return null;

  const answered = blocks.filter((block) => firstTries.has(block.id));
  const right = answered.filter((block) => firstTries.get(block.id)).length;
  const missed = blocks.find((block) => firstTries.get(block.id) === false || !firstTries.has(block.id));
  const missedPage = missed
    ? pages.findIndex(
        (page) =>
          page.kind === 'section' && listAnswerableBlocks(page.content.doc).some((block) => block.node === missed.node),
      )
    : -1;
  const skills = new Set(blocks.map((block) => block.skill).filter(Boolean));
  const lessonMastery = (mastery ?? []).filter((entry) => skills.has(entry.skill));

  return (
    <div className="flex flex-wrap items-center gap-2 border border-border bg-muted/40 px-3 py-2 text-xs print:hidden">
      <TargetIcon weight="bold" className="h-4 w-4 text-primary" />
      <span className="font-semibold">
        {answered.length
          ? `${right} of ${blocks.length} right first time`
          : `${blocks.length} question${blocks.length === 1 ? '' : 's'} in this lesson`}
      </span>
      {lessonMastery.map((entry) => (
        <span key={entry.skill} className={cn('border px-2 py-0.5', LEVEL_CLASS[entry.level])}>
          {skillLabel(entry.skill)}: {MASTERY_LABELS[entry.level]}
        </span>
      ))}
      {missedPage >= 0 ? (
        <button
          type="button"
          onClick={() => onGoToPage(missedPage)}
          className="ml-auto font-semibold text-primary underline-offset-2 hover:underline"
        >
          {firstTries.has(missed?.id ?? '') ? 'Try the one you missed' : 'Answer the rest'}
        </button>
      ) : null}
    </div>
  );
};
