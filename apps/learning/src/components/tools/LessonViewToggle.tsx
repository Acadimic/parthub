import { Button, Tooltip } from '@repo/ui/app';
import { cn } from '@repo/ui/lib';
import { LessonViewMode } from '@enums';
import { ArticleIcon, BookOpenTextIcon, ListNumbersIcon, PlayIcon } from '@phosphor-icons/react';
import { useSelectorLookups } from '@stores';
import { openCourseBook } from '@utils/course-book';

interface IViewModeToggleProps {
  /** What each view is called over this content: a lesson's topics, or a course's revision cards. */
  labels: Record<LessonViewMode, string>;
  /** Further buttons in the same pill. */
  children?: React.ReactNode;
}

const MODES: { mode: LessonViewMode; icon: React.ReactNode }[] = [
  { mode: LessonViewMode.PLAY, icon: <PlayIcon weight="bold" className="h-3.5 w-3.5" /> },
  { mode: LessonViewMode.READER, icon: <ListNumbersIcon weight="bold" className="h-3.5 w-3.5" /> },
  { mode: LessonViewMode.FULL, icon: <ArticleIcon weight="bold" className="h-3.5 w-3.5" /> },
];

/** Play, one at a time or everything, as three icons in one pill. The choice is remembered. */
export const ViewModeToggle = ({ labels, children }: IViewModeToggleProps) => {
  const { lessonViewMode, setLessonViewMode } = useSelectorLookups();
  return (
    <div
      className="flex shrink-0 items-center gap-0.5 rounded-full bg-muted/60 p-0.5"
      role="group"
      aria-label="Lesson view"
    >
      {MODES.map(({ mode, icon }) => {
        const isActive = lessonViewMode === mode;
        return (
          <Tooltip key={mode} title={labels[mode]}>
            <Button
              isRound
              isSubtle={!isActive}
              aria-label={labels[mode]}
              aria-pressed={isActive}
              className={cn('h-7 w-7 p-0', !isActive && 'text-muted-foreground hover:text-foreground')}
              onClick={() => setLessonViewMode(mode)}
              leftsection={icon}
            />
          </Tooltip>
        );
      })}
      {children}
    </div>
  );
};

const LESSON_LABELS: Record<LessonViewMode, string> = {
  [LessonViewMode.PLAY]: 'Play: one step at a time, full screen',
  [LessonViewMode.READER]: 'Topics: one at a time',
  [LessonViewMode.FULL]: 'Full lesson on one page',
};

/**
 * The lesson's view toggle, at the start of the progress strip, then a button that opens the whole
 * course as pages. That one only opens the book, so nothing is kept for it.
 */
export const LessonViewToggle = () => (
  <ViewModeToggle labels={LESSON_LABELS}>
    <span aria-hidden className="mx-0.5 h-3.5 w-px bg-border" />
    <Tooltip title="Whole course as pages">
      <Button
        isRound
        isSubtle
        aria-label="Open the whole course as pages"
        className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
        onClick={openCourseBook}
        leftsection={<BookOpenTextIcon weight="bold" className="h-3.5 w-3.5" />}
      />
    </Tooltip>
  </ViewModeToggle>
);
