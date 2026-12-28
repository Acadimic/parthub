import { cn } from '@repo/ui/lib';
import { NotebookIcon } from '@phosphor-icons/react';
import { useSelectorStore } from '@stores';
import { countCards } from '../notes';
import { CourseNotesPanel } from './CourseNotesPanel';
import { useCourseNotes } from './NotesLevels';

const cardsLabel = (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`;

/**
 * Quick revision (the course notes) as a module of its own at the top of Contents: opening it shows the whole course's
 * notes in the content area, where a lesson shows.
 */
export const CourseNotesRow = ({ courseId, onOpen }: { courseId: string; onOpen: () => void }) => {
  const { notes } = useCourseNotes(courseId);
  const isOpen = useSelectorStore((state) => state.isCourseNotesOpen);
  if (notes && !notes.length) return null;
  return (
    <button
      type="button"
      aria-current={isOpen ? 'true' : undefined}
      onClick={() => {
        useSelectorStore.getState().setIsCourseNotesOpen(true);
        onOpen();
      }}
      className={cn(
        'flex w-full items-center gap-3 border-b border-l-2 border-b-border px-4 py-3 text-left transition-colors hover:bg-accent/60',
        isOpen ? 'border-l-primary bg-accent' : 'border-l-transparent',
      )}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <NotebookIcon weight="bold" className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">Quick revision</span>
        <span className="block text-xs text-muted-foreground">
          {notes ? `${cardsLabel(countCards(notes))} · every formula and key point` : 'Every formula and key point'}
        </span>
      </span>
    </button>
  );
};

/** The course's notes in the learning view's content area, read like a lesson. */
export const CourseNotesContent = ({ courseId }: { courseId: string }) => {
  const { notes } = useCourseNotes(courseId);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
          <NotebookIcon weight="bold" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-foreground">Quick revision</h1>
          <p className="text-sm text-muted-foreground">
            {notes ? `${cardsLabel(countCards(notes))}: every formula and key point, level by level` : 'Loading…'}
          </p>
        </div>
      </div>
      <div className="border border-border bg-card">
        <CourseNotesPanel courseId={courseId} />
      </div>
    </div>
  );
};
