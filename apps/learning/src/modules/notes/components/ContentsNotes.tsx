import { cn } from '@repo/ui/lib';
import { NotebookIcon } from '@phosphor-icons/react';
import { useSelectorStore } from '@stores';
import { countCards } from '../notes';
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
