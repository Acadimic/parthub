import { Button } from '@repo/ui/app';
import { RichTextView } from '@repo/ui/content';
import { Popover } from '@repo/ui/core';
import { cn } from '@repo/ui/lib';
import { READER_SURFACE_ATTR, useReaderGestures } from '@hooks/reader-gestures.hook';
import { ArrowRightIcon, CaretDownIcon, CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react';
import { type IRevisionCard, useOpenNotesLesson } from '../notes';
import { type IRevisionViewProps } from './CourseNotesContent';

/** The level in hand, opening the list of levels; picking one goes to its first card. */
const LevelPicker = ({ cards, index, onGoTo }: Omit<IRevisionViewProps, 'courseId'>) => {
  const current = cards[index].level;
  const firstCards: IRevisionCard[] = cards.filter((card, position) => card.levelStart === position);
  return (
    <Popover
      triggerClassName="flex min-w-0"
      className="w-80 max-w-[calc(100vw-2rem)] p-1"
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      trigger={
        <Button
          isSubtle
          aria-label={`Choose a level: ${current.title}`}
          className="h-8 min-w-0 max-w-full px-2 text-sm font-semibold hover:bg-muted [&>div]:min-w-0"
          labelClassName="min-w-0 truncate"
          rightsection={<CaretDownIcon weight="bold" className="h-3 w-3 shrink-0 text-muted-foreground" />}
        >
          {current.title}
        </Button>
      }
    >
      {({ handleClose }) => (
        <ol className="max-h-[60vh] overflow-y-auto">
          {firstCards.map(({ level, levelStart, levelSize }) => (
            <li key={level.key}>
              <Button
                isSubtle
                isFull
                aria-current={level.key === current.key || undefined}
                className={cn(
                  'h-auto px-2 py-2 text-left text-sm hover:bg-muted [&>div]:justify-start',
                  level.key === current.key ? 'font-semibold text-primary' : 'font-normal text-foreground',
                )}
                labelClassName="flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => {
                  onGoTo(levelStart);
                  handleClose();
                }}
              >
                <span className="min-w-0 flex-1 truncate">{level.title}</span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{levelSize}</span>
              </Button>
            </li>
          ))}
        </ol>
      )}
    </Popover>
  );
};

/** One revision card at a time, turned by the pager, a tap on either edge or the arrow keys. */
export const RevisionReader = ({ courseId, cards, index, onGoTo }: IRevisionViewProps) => {
  const openLesson = useOpenNotesLesson(courseId);
  const isFirst = index === 0;
  const isLast = index === cards.length - 1;
  const goPrevious = () => !isFirst && onGoTo(index - 1);
  const goNext = () => !isLast && onGoTo(index + 1);
  const { handlers } = useReaderGestures({ onNext: goNext, onPrevious: goPrevious });
  const card = cards[index];

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-border px-2 py-1 md:px-3">
        <LevelPicker cards={cards} index={index} onGoTo={onGoTo} />
      </div>
      {/* The card scrolls inside the frame, so the pager stays where it is from card to card. */}
      <div className="relative min-h-[240px] flex-1" {...{ [READER_SURFACE_ATTR]: '' }} {...handlers}>
        <div key={card.key} className="absolute inset-0 flex flex-col overflow-y-auto">
          <div className="mx-auto my-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-6 md:px-8">
            <div className="flex items-center justify-between gap-3">
              <h2 className="min-w-0 text-sm font-semibold text-muted-foreground">{card.lesson.name}</h2>
              <Button
                isSubtle
                className="shrink-0 px-2 text-sm text-primary"
                onClick={() => openLesson(card.lesson)}
                rightsection={<ArrowRightIcon weight="bold" className="h-4 w-4" />}
              >
                Open lesson
              </Button>
            </div>
            <RichTextView value={card.content} />
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 border-t border-border bg-muted/20 px-2 py-1.5 md:px-3">
        <Button
          isSecondary
          isRound
          disabled={isFirst}
          aria-label="Previous card"
          className="h-8 shrink-0 px-2.5 text-xs"
          onClick={goPrevious}
          leftsection={<CaretLeftIcon weight="bold" className="h-3.5 w-3.5" />}
        >
          Previous
        </Button>
        <span aria-live="polite" className="flex-1 text-center font-mono text-xs text-muted-foreground">
          {index + 1} of {cards.length}
        </span>
        <Button
          isRound
          disabled={isLast}
          aria-label="Next card"
          className="h-8 shrink-0 px-2.5 text-xs"
          onClick={goNext}
          rightsection={<CaretRightIcon weight="bold" className="h-3.5 w-3.5" />}
        >
          Next
        </Button>
      </div>
    </div>
  );
};
