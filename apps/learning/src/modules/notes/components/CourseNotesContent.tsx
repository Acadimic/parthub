import { Button } from '@repo/ui/app';
import { ViewModeToggle } from '@components/tools';
import { LessonViewMode } from '@enums';
import { ArrowSquareOutIcon, NotebookIcon, PrinterIcon } from '@phosphor-icons/react';
import { useNotesStore, useSelectorStore } from '@stores';
import { useRouter } from 'next/router';
import { useMemo } from 'react';
import { type IRevisionCard, listRevisionCards } from '../notes';
import { NotesLevels, useCourseNotes } from './NotesLevels';
import { RevisionPlayer } from './RevisionPlayer';
import { RevisionReader } from './RevisionReader';

const VIEW_LABELS: Record<LessonViewMode, string> = {
  [LessonViewMode.PLAY]: 'Play: one card at a time, full screen',
  [LessonViewMode.READER]: 'Cards: one at a time',
  [LessonViewMode.FULL]: 'All cards on one page',
};

const cardsLabel = (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`;

/** What the one-at-a-time views share: the cards, the one in hand, and the move to another. */
export interface IRevisionViewProps {
  courseId: string;
  cards: IRevisionCard[];
  index: number;
  onGoTo: (index: number) => void;
}

/**
 * Quick revision in the learning view's content area, in the view lessons are read in: one card at
 * a time, played full screen, or every card on one page.
 */
export const CourseNotesContent = ({ courseId }: { courseId: string }) => {
  const { push } = useRouter();
  const { notes, levels } = useCourseNotes(courseId);
  const viewMode = useSelectorStore((state) => state.lessonViewMode);
  const storedIndex = useNotesStore((state) => state.cardIndexByCourse[courseId] ?? 0);
  const cards = useMemo(() => listRevisionCards(levels), [levels]);

  const view: IRevisionViewProps = {
    courseId,
    cards,
    index: Math.min(storedIndex, Math.max(cards.length - 1, 0)),
    onGoTo: (index) => useNotesStore.getState().setCardIndex(courseId, index),
  };
  // Loading, failed and empty are the full page's own states, so every view falls back to it.
  const isFull = viewMode === LessonViewMode.FULL || !cards.length;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
          <NotebookIcon weight="bold" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-foreground">Quick revision</h1>
          <p className="text-sm text-muted-foreground">
            {notes ? `${cardsLabel(cards.length)}: every formula and key point, level by level` : 'Loading…'}
          </p>
        </div>
      </div>
      <div className="flex flex-1 flex-col border border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border bg-muted/30 px-2 py-1 md:px-3">
          <ViewModeToggle labels={VIEW_LABELS} />
          <div className="ml-auto flex gap-2">
            <Button
              isSecondary
              className="h-8 px-3 text-xs"
              onClick={() => void push(`/courses/${courseId}/notes`)}
              leftsection={<ArrowSquareOutIcon weight="bold" className="h-4 w-4" />}
            >
              Open as page
            </Button>
            <Button
              isSecondary
              className="h-8 px-3 text-xs"
              onClick={() => window.open(`/courses/${courseId}/print?notes=1`, '_blank')}
              leftsection={<PrinterIcon weight="bold" className="h-4 w-4" />}
            >
              Print
            </Button>
          </div>
        </div>
        {isFull ? (
          <div className="px-4 py-4 md:px-6">
            <NotesLevels courseId={courseId} isCompact={false} anchorPrefix="panel-notes-" />
          </div>
        ) : null}
        {!isFull && viewMode === LessonViewMode.READER ? <RevisionReader {...view} /> : null}
        {!isFull && viewMode === LessonViewMode.PLAY ? <RevisionPlayer {...view} /> : null}
      </div>
    </div>
  );
};
