import { Button } from '@repo/ui/app';
import { RichTextView } from '@repo/ui/content';
import { LessonViewMode } from '@enums';
import { PlayerActions, PlayerFrame, PlayerTopBar } from '@modules/lesson-player';
import { CheckCircleIcon } from '@phosphor-icons/react';
import { speechLinesOf } from '@repo/shared/utils';
import { useSelectorStore } from '@stores';
import { useMemo, useState } from 'react';
import { type IRevisionCard } from '../notes';
import { type IRevisionViewProps } from './CourseNotesContent';

const noop = () => undefined;

interface IFinishProps {
  card: IRevisionCard;
  /** The first card of the level after this one; undefined at the end of the course. */
  next: IRevisionCard | undefined;
  onNext: () => void;
  onReplay: () => void;
  onClose: () => void;
}

/** The end of a level: on to the next one, or through this one again. */
const RevisionFinish = ({ card, next, onNext, onReplay, onClose }: IFinishProps) => (
  <div className="mx-auto flex w-full max-w-[600px] flex-1 flex-col items-center gap-6 px-6 pb-6 pt-12 text-center">
    <CheckCircleIcon weight="fill" className="h-20 w-20 text-success" />
    <div className="flex flex-col gap-1">
      <h1 className="text-3xl font-bold text-foreground">{next ? 'Revised' : 'All revised'}</h1>
      <p className="text-base text-muted-foreground">
        {card.level.title} · {card.levelSize} {card.levelSize === 1 ? 'card' : 'cards'}
      </p>
    </div>
    <div className="mt-auto flex w-full flex-col gap-2">
      {next ? (
        <Button isFull className="h-12 text-base" onClick={onNext} autoFocus>
          Next: {next.level.title}
        </Button>
      ) : null}
      <div className="flex gap-2">
        <Button isSecondary isFull className="h-11" onClick={onReplay}>
          Revise again
        </Button>
        <Button isSecondary isFull className="h-11" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  </div>
);

/**
 * Quick revision played full screen, a level at a time: a whole course can be a hundred cards, so
 * each level ends on a finish screen that offers the next.
 */
export const RevisionPlayer = ({ cards, index, onGoTo }: IRevisionViewProps) => {
  const [isFinished, setIsFinished] = useState(false);
  const card = cards[index];
  const { levelStart, levelSize } = card;
  const lines = useMemo(
    () => (isFinished ? [] : speechLinesOf(card.content.doc.content ?? [])),
    [card.content, isFinished],
  );

  const goTo = (next: number) => {
    setIsFinished(false);
    onGoTo(next);
  };
  const close = () => useSelectorStore.getState().setLessonViewMode(LessonViewMode.READER);
  const nextLevel = cards[levelStart + levelSize];

  return (
    <PlayerFrame label="Quick revision" onClose={close}>
      <PlayerTopBar
        total={levelSize}
        current={index - levelStart + 1}
        lines={lines}
        speechKey={isFinished ? 'finish' : card.key}
        // Nothing to answer, so every card of the level can be jumped to.
        reached={levelSize - 1}
        onGoTo={(position) => goTo(levelStart + position)}
        onClose={close}
      />
      <div key={isFinished ? 'finish' : card.key} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {isFinished ? (
          <RevisionFinish
            card={card}
            next={nextLevel}
            onNext={() => goTo(levelStart + levelSize)}
            onReplay={() => goTo(levelStart)}
            onClose={close}
          />
        ) : (
          <div className="mx-auto my-auto flex w-full max-w-[640px] flex-col gap-3 px-5 py-6">
            <p className="text-sm font-semibold text-muted-foreground">
              {card.level.title} · {card.lesson.name}
            </p>
            <RichTextView value={card.content} className="text-lg leading-8" />
          </div>
        )}
      </div>
      {isFinished ? null : (
        <PlayerActions
          hasQuestion={false}
          isReady={false}
          canGoBack={index > levelStart}
          onBack={() => goTo(index - 1)}
          onCheck={noop}
          onNext={() => (index === levelStart + levelSize - 1 ? setIsFinished(true) : goTo(index + 1))}
        />
      )}
    </PlayerFrame>
  );
};
