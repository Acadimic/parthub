import { Button } from '@repo/ui/app';
import { RichTextView } from '@repo/ui/content';
import { ArrowRightIcon } from '@phosphor-icons/react';
import { type ILessonNotes, richTextOfCards } from '@repo/shared/utils';
import { useMemo } from 'react';

interface IProps {
  lessons: ILessonNotes[];
  /** Opens a lesson; null where leaving is not on offer, such as in the middle of a paper. */
  onOpenLesson: ((lesson: ILessonNotes) => void) | null;
}

const LessonCards = ({ lesson, onOpenLesson }: { lesson: ILessonNotes } & Pick<IProps, 'onOpenLesson'>) => {
  const value = useMemo(() => richTextOfCards(lesson.cards), [lesson.cards]);
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-1.5">
        <h3 className="min-w-0 text-base font-semibold text-foreground">{lesson.name}</h3>
        {onOpenLesson ? (
          <Button
            isSubtle
            className="shrink-0 px-2 text-sm text-primary"
            onClick={() => onOpenLesson(lesson)}
            rightsection={<ArrowRightIcon weight="bold" className="h-4 w-4" />}
          >
            Open lesson
          </Button>
        ) : null}
      </div>
      <RichTextView value={value} />
    </section>
  );
};

/** Notes grouped under the lesson each came from, in course order. */
export const NoteLessons = ({ lessons, onOpenLesson }: IProps) => (
  <div className="flex flex-col gap-6">
    {lessons.map((lesson) => (
      <LessonCards key={lesson.material} lesson={lesson} onOpenLesson={onOpenLesson} />
    ))}
  </div>
);
