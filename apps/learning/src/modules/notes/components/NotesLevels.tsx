import { Button } from '@repo/ui/app';
import { useRequest } from '@repo/ui/hooks';
import { cn } from '@repo/ui/lib';
import { BlankState } from '@components/others';
import { ArrowClockwiseIcon } from '@phosphor-icons/react';
import { useNotesStore } from '@stores';
import { useEffect, useMemo } from 'react';
import { groupNotesByLevel, useOpenNotesLesson } from '../notes';
import { NoteLessons } from './NoteLessons';

/** A course's notes, loaded once and shared by the Notes page and the course panel's Notes tab. */
export const useCourseNotes = (courseId: string) => {
  const notes = useNotesStore((state) => state.notesByCourse[courseId]);
  const request = useRequest(useNotesStore, 'notes');
  const levels = useMemo(() => groupNotesByLevel(notes ?? []), [notes]);
  useEffect(() => {
    if (courseId) void useNotesStore.getState().loadNotes(courseId);
  }, [courseId]);
  return { notes, levels, request };
};

interface IProps {
  courseId: string;
  /** The narrow course panel: smaller level headings and a shorter skeleton. */
  isCompact: boolean;
  /** The id prefix of each level's section, which the page's level buttons scroll to. */
  anchorPrefix: string;
}

/** Every level of a course's notes, each lesson's cards under its name, with the load states. */
export const NotesLevels = ({ courseId, isCompact, anchorPrefix }: IProps) => {
  const { notes, levels, request } = useCourseNotes(courseId);
  const openLesson = useOpenNotesLesson(courseId);

  if (!notes && request.isFailed) {
    return (
      <BlankState
        className="py-16"
        label="Could not load quick revision"
        description={request.error || 'Something went wrong on our side. Please try again.'}
        action={
          <Button
            isSecondary
            onClick={() => useNotesStore.getState().loadNotes(courseId)}
            leftsection={<ArrowClockwiseIcon weight="bold" className="h-4 w-4" />}
          >
            Try again
          </Button>
        }
      />
    );
  }
  if (!notes) {
    return (
      <div className="flex animate-pulse flex-col gap-4" aria-busy="true" aria-label="Loading quick revision">
        {(isCompact ? [0, 1] : [0, 1, 2]).map((index) => (
          <div key={index} className="h-32 bg-muted" />
        ))}
      </div>
    );
  }
  if (!levels.length) {
    return (
      <BlankState
        className="py-16"
        label="Nothing to revise yet"
        description="This course's lessons have no formula or key-point cards."
      />
    );
  }
  return (
    <div className={cn('flex flex-col', isCompact ? 'gap-8' : 'gap-10')}>
      {levels.map((level) => (
        <section key={level.key} id={`${anchorPrefix}${level.key}`} className="flex scroll-mt-28 flex-col gap-4">
          <h2 className={cn('font-bold text-foreground', isCompact ? 'text-base' : 'text-xl')}>{level.title}</h2>
          <NoteLessons lessons={level.lessons} onOpenLesson={openLesson} />
        </section>
      ))}
    </div>
  );
};
