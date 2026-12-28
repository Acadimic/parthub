import { Button } from '@repo/ui/app';
import { BlankState } from '@components/others';
import { useLoadOnce } from '@repo/ui/hooks';
import { ArrowLeftIcon, PrinterIcon } from '@phosphor-icons/react';
import { isObjectId } from '@repo/shared/utils';
import { useCourseStore } from '@stores';
import { useRouter } from 'next/router';
import { NotesLevels, useCourseNotes } from './components/NotesLevels';
import { countCards } from './notes';
interface IProps {
  /** The course's id or its slug, as the address gives it. */
  course: string;
}

/**
 * Every formula, idea and Key point of a course on one page, level by level and lesson by lesson,
 * to read through in a few minutes before a test. Built from the lessons' concept cards.
 */
export const CourseNotes = ({ course: param }: IProps) => {
  const { push } = useRouter();
  const catalogue = useLoadOnce(useCourseStore, 'courses', (state) => state.loadCourses);
  const courseId = useCourseStore((state) => (isObjectId(param) ? param : (state.getCourseBySlug(param)?._id ?? '')));
  const courseName = useCourseStore((state) => state.courseMap[courseId]?.name ?? '');
  const { notes, levels } = useCourseNotes(courseId);

  if (!courseId && (catalogue.isLoaded || catalogue.isFailed)) {
    return (
      <BlankState
        className="py-24"
        label="Course not found"
        description="It may have been unpublished, or the link is no longer valid."
        action={<Button isSecondary onClick={() => void push('/courses')} text="Browse courses" />}
      />
    );
  }

  return (
    <div className="h-full overflow-auto">
      <header className="sticky top-0 z-10 border-b border-border bg-background">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-4 py-2">
          <Button
            isSubtle
            aria-label="Back to the course"
            className="rounded-full p-1.5"
            onClick={() => void push(`/courses/${courseId}/modules`)}
            leftsection={<ArrowLeftIcon weight="bold" className="h-5 w-5" />}
          />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold text-foreground">Quick revision</h1>
            <p className="truncate text-xs text-muted-foreground">
              {courseName}
              {notes ? ` · ${countCards(notes)} cards` : ''}
            </p>
          </div>
          <Button
            isSecondary
            disabled={!levels.length}
            onClick={() => window.open(`/courses/${courseId}/print?notes=1`, '_blank')}
            leftsection={<PrinterIcon weight="bold" className="h-4 w-4" />}
          >
            Print
          </Button>
        </div>
        {levels.length > 1 ? (
          <nav
            aria-label="Levels"
            className="no-scrollbar mx-auto flex w-full max-w-3xl gap-2 overflow-x-auto px-4 pb-2"
          >
            {levels.map((level) => (
              <Button
                key={level.key}
                isSecondary
                className="h-8 shrink-0 px-3 text-xs"
                onClick={() => document.getElementById(`notes-${level.key}`)?.scrollIntoView({ behavior: 'smooth' })}
              >
                {level.title}
              </Button>
            ))}
          </nav>
        ) : null}
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 py-6">
        <NotesLevels courseId={courseId} isCompact={false} anchorPrefix="notes-" />
      </main>
    </div>
  );
};
