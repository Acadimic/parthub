import {
  ArrowCounterClockwiseIcon,
  CheckCircleIcon,
  LightbulbIcon,
  QuestionIcon,
  SpeakerHighIcon,
  StopIcon,
  XCircleIcon,
} from '@phosphor-icons/react';
import type { IRichTextNode } from '@repo/shared/interfaces';
import { type ReactNode, useId, useMemo, useRef, useState } from 'react';
import { usePlayerQuestion } from '../player';
import { useAnswerable } from '../answers';
import { ProblemText } from '../problem/ProblemCard';
import { cn } from '../../lib/cn';
import { GENDER_TEXT } from '../gender';
import { AnsweredRunScope } from '../runner/run-context';
import { SPEECH_RATES } from '../speech/player';
import { useSpeech } from '../speech/use-speech';
import { ActivityFrame, type ISpoken, OUTLINE_PILL } from './ActivityFrame';
import { optionOrder } from './option-order';

export interface ICheckOption {
  isCorrect: boolean;
  content: ReactNode;
  /**
   * When the option holds pronounced text: its words as plain text and what they say. The option is
   * itself a button, so a pronounced word inside it cannot be its own button; it gets a speaker
   * beside the option instead.
   */
  spoken: (ISpoken & { label: string }) | null;
  /** What picking this option shows about the learner's thinking, or `''`. */
  feedback: string;
}

/** The speaker beside a pronounced option. */
const OptionSpeaker = ({ spoken }: { spoken: ISpoken }) => {
  const id = useId();
  const { status, play, stop } = useSpeech(id);
  const isBusy = status !== 'idle';
  return (
    <button
      type="button"
      onClick={() =>
        isBusy
          ? stop()
          : play({
              segments: [spoken.text],
              lang: spoken.pronunciation.lang,
              audio: spoken.pronunciation.audio,
              rate: SPEECH_RATES.normal,
            })
      }
      aria-label={isBusy ? 'Stop' : `Hear ${spoken.text}`}
      className={cn(
        'flex w-10 shrink-0 items-center justify-center border border-l-0 border-border transition-colors print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isBusy ? 'bg-primary text-primary-foreground' : 'bg-background text-primary hover:bg-primary/10',
      )}
    >
      {isBusy ? <StopIcon className="h-4 w-4" weight="fill" /> : <SpeakerHighIcon className="h-4 w-4" weight="bold" />}
    </button>
  );
};

/** What an option says: a pronounced word as plain text with its IAST, or the option as written. */
const OptionLabel = ({ option }: { option: ICheckOption }) => {
  const { spoken } = option;
  if (!spoken) return <>{option.content}</>;
  const { pronunciation, label, text } = spoken;
  return (
    <span className="flex flex-col">
      <span
        lang={pronunciation.lang}
        className={cn('text-base', pronunciation.gender && GENDER_TEXT[pronunciation.gender])}
      >
        {label}
      </span>
      {pronunciation.translit && label === text ? (
        <span className="text-xxs italic text-muted-foreground">{pronunciation.translit}</span>
      ) : null}
    </span>
  );
};

interface IOptionRowProps {
  option: ICheckOption;
  isPicked: boolean;
  /** Chosen in the lesson player, and not yet checked. */
  isSelected: boolean;
  isSolved: boolean;
  /** In the lesson player: a taller row and bigger text, easy to hit with a thumb. */
  isLarge: boolean;
  onPick: () => void;
}

/** One option: the button that answers, and a speaker beside it when the option is pronounced. */
/** An option's fill: right or wrong once answered, chosen in the player, or plain. */
const optionTone = (isPicked: boolean, isSelected: boolean, isCorrect: boolean): string => {
  if (isPicked) {
    return isCorrect ? 'border-success bg-success/15 animate-pop-in' : 'border-warning bg-warning/15';
  }
  if (isSelected) return 'border-primary bg-primary/10';
  return 'border-border bg-background hover:bg-accent';
};

const OptionRow = ({ option, isPicked, isSelected, isSolved, isLarge, onPick }: IOptionRowProps) => {
  const isShownRight = isPicked && option.isCorrect;
  const isShownWrong = isPicked && !option.isCorrect;
  return (
    <div className="flex">
      <button
        type="button"
        onClick={onPick}
        aria-pressed={isPicked || isSelected}
        className={cn(
          'flex min-w-0 flex-1 items-center gap-2 border py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_p]:my-0',
          isLarge ? 'min-h-14 px-4 text-base' : 'min-h-11 px-3 text-sm',
          optionTone(isPicked, isSelected, option.isCorrect),
          isSolved && !isPicked && 'opacity-60',
          // In print the right answers are marked, since nobody can tap a page.
          option.isCorrect && 'print:border-success print:bg-success/15',
        )}
      >
        <span className="min-w-0 flex-1">
          <OptionLabel option={option} />
        </span>
        {isShownRight ? <CheckCircleIcon className="h-5 w-5 shrink-0 text-success" weight="fill" /> : null}
        {isShownWrong ? <XCircleIcon className="h-5 w-5 shrink-0 text-warning" weight="fill" /> : null}
      </button>
      {option.spoken ? <OptionSpeaker spoken={option.spoken} /> : null}
    </div>
  );
};

/** What a wrong pick says: the option's own note, maths and all, when it has one. */
const wrongLine = (feedback: string): ReactNode =>
  feedback ? (
    <>
      Not quite. <ProblemText text={feedback} /> Try another.
    </>
  ) : (
    'Not this one. Try another.'
  );

interface ICheckActionsProps {
  isHintShown: boolean;
  isHintOpen: boolean;
  onHint: () => void;
  isAgainShown: boolean;
  onAgain: () => void;
}

const CheckActions = ({ isHintShown, isHintOpen, onHint, isAgainShown, onAgain }: ICheckActionsProps) => (
  <>
    {isHintShown ? (
      <button type="button" onClick={onHint} aria-expanded={isHintOpen} className={OUTLINE_PILL}>
        <LightbulbIcon className="h-3.5 w-3.5" weight="bold" />
        Hint
      </button>
    ) : null}
    {isAgainShown ? (
      <button type="button" onClick={onAgain} className={OUTLINE_PILL}>
        <ArrowCounterClockwiseIcon className="h-3.5 w-3.5" weight="bold" />
        Again
      </button>
    ) : null}
  </>
);

/** Under the options outside the player: the note on a wrong pick, then the "why" once solved. */
const InlineFeedback = ({ wrong, why, isSolved }: { wrong: ReactNode; why: ReactNode | null; isSolved: boolean }) => (
  <>
    {/* Always there, so the card does not change height when a wrong answer is picked. */}
    <p className="mt-3 min-h-5 text-sm text-muted-foreground print:hidden" aria-live="polite">
      {wrong}
    </p>
    {why ? (
      <div
        aria-live="polite"
        className={cn(
          'mt-3 border-l-2 border-success bg-success/10 px-3 py-2 text-sm animate-fade-in [&>*:first-child]:mt-0 [&>*:last-child]:mb-0',
          !isSolved && 'hidden print:block',
        )}
      >
        {why}
      </div>
    ) : null}
  </>
);

interface ICheckInPlayer {
  options: ICheckOption[];
  why: ReactNode | null;
  picked: number[];
  isSolved: boolean;
  /** Grades and records one option. */
  pick: (index: number) => void;
  onRevealed: () => void;
}

/**
 * The check in the lesson player: a tap only chooses, and the player's Check grades the choice
 * (`content/player.tsx`). Outside the player a tap grades at once, as `choose` then does.
 */
const useCheckInPlayer = ({ options, why, picked, isSolved, pick, onRevealed }: ICheckInPlayer) => {
  const [selected, setSelected] = useState<number | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const isPlayed = usePlayerQuestion(useId(), {
    isReady: selected !== null && !isSolved && !isRevealed,
    check: () => {
      if (selected === null) return { isCorrect: false, body: 'Choose an answer first.' };
      const option = options[selected];
      pick(selected);
      setSelected(null);
      if (option?.isCorrect) return { isCorrect: true, body: why ?? 'That is right.' };
      return {
        isCorrect: false,
        body: option?.feedback ? <ProblemText text={option.feedback} /> : 'Not this one. Have another look.',
      };
    },
    retry: () => setSelected(null),
    show: () => {
      setIsRevealed(true);
      onRevealed();
      return why ?? 'The right answer is marked.';
    },
  });

  const choose = (index: number) => {
    if (!isPlayed) pick(index);
    else if (!isSolved && !isRevealed && !picked.includes(index)) setSelected(index);
  };

  return { isPlayed, selected, isRevealed, choose };
};

/** The question itself: the biggest text on the screen in the player, body text in reading. */
const CheckPrompt = ({ isLarge, children }: { isLarge: boolean; children: ReactNode }) => (
  <div className={cn('[&>*:first-child]:mt-0 [&>*:last-child]:mb-0', isLarge && 'text-xl font-semibold leading-8')}>
    {children}
  </div>
);

interface IOptionListProps {
  options: ICheckOption[];
  /** Stored indexes in the order shown. */
  order: number[];
  picked: number[];
  selected: number | null;
  isRevealed: boolean;
  isSolved: boolean;
  isLarge: boolean;
  onChoose: (index: number) => void;
}

/** The options in their shown order: one column of big rows in the player, two columns in reading. */
const OptionList = ({
  options,
  order,
  picked,
  selected,
  isRevealed,
  isSolved,
  isLarge,
  onChoose,
}: IOptionListProps) => (
  <div className={cn('grid', isLarge ? 'mt-5 gap-3' : 'mt-3 gap-2 sm:grid-cols-2')}>
    {order.map((index) => {
      const option = options[index];
      return option ? (
        <OptionRow
          key={index}
          option={option}
          isPicked={picked.includes(index) || (isRevealed && option.isCorrect)}
          isSelected={selected === index}
          isSolved={isSolved || isRevealed}
          isLarge={isLarge}
          onPick={() => onChoose(index)}
        />
      ) : null;
    })}
  </div>
);

interface ICheckBlockProps {
  /** The stored node, which is what identifies the question when an answer is recorded. */
  node: IRichTextNode;
  prompt: ReactNode;
  options: ICheckOption[];
  /** Shown once the learner has found a right answer; also explains a wrong pick. */
  why: ReactNode | null;
  /** A nudge offered before answering, or `''`. */
  hint: string;
  /** False when an option refers to its place in the list ("both of the above"). */
  canShuffle: boolean;
}

/**
 * A question answered on the spot: a tap marks the option right or wrong at once, the explanation
 * opens beside it, and a wrong pick can be tried again. Any option marked correct counts, so a
 * question with two valid answers accepts both. A wrong option may say what it shows about the
 * learner's thinking. Each pick is reported to the lesson's `AnswerReporter`, when there is one.
 * Code inside can be run once a right answer has been found, and stays runnable after "Again".
 */
export const CheckBlock = ({ node, prompt, options, why, hint, canShuffle }: ICheckBlockProps) => {
  const [picked, setPicked] = useState<number[]>([]);
  const [isAnswered, setIsAnswered] = useState(false);
  const [isHintOpen, setIsHintOpen] = useState(false);
  const { blockId, report } = useAnswerable(node);
  // Shown shuffled, answered and recorded by the stored index.
  const order = useMemo(
    () => (canShuffle ? optionOrder(options.length, blockId) : options.map((_option, index) => index)),
    [canShuffle, options.length, blockId],
  );
  const shownAt = useRef(Date.now());
  // Counted across "Again" and kept once opened: a learner who has seen the answer or the hint is
  // not on a fresh first try.
  const tries = useRef(0);
  const isHintSeen = useRef(false);
  const last = picked[picked.length - 1];
  const isSolved = last !== undefined && options[last]?.isCorrect;
  const isWrong = last !== undefined && !options[last]?.isCorrect;

  const pick = (index: number) => {
    if (isSolved || picked.includes(index)) return;
    const isCorrect = options[index]?.isCorrect === true;
    report({
      blockId,
      answer: { kind: 'check', option: index },
      try: tries.current + 1,
      hintUsed: isHintSeen.current,
      timeMs: Date.now() - shownAt.current,
      isCorrect,
    });
    tries.current += 1;
    setPicked((current) => [...current, index]);
    if (isCorrect) setIsAnswered(true);
  };

  const { isPlayed, selected, isRevealed, choose } = useCheckInPlayer({
    options,
    why,
    picked,
    isSolved: !!isSolved,
    pick,
    onRevealed: () => setIsAnswered(true),
  });

  const again = () => {
    setPicked([]);
    shownAt.current = Date.now();
  };

  return (
    <AnsweredRunScope isAnswered={isAnswered}>
      <ActivityFrame
        isBare={isPlayed}
        icon={QuestionIcon}
        title="Quick check"
        actions={
          <CheckActions
            isHintShown={!!hint && !isSolved}
            isHintOpen={isHintOpen}
            onHint={() => {
              isHintSeen.current = true;
              setIsHintOpen((open) => !open);
            }}
            isAgainShown={picked.length > 0 && !isPlayed}
            onAgain={again}
          />
        }
      >
        <CheckPrompt isLarge={isPlayed}>{prompt}</CheckPrompt>
        {hint && isHintOpen && !isSolved ? (
          <p className="mt-2 border-l-2 border-warning bg-warning/10 px-3 py-2 text-sm animate-fade-in">
            <ProblemText text={hint} />
          </p>
        ) : null}
        <OptionList
          options={options}
          order={order}
          picked={picked}
          selected={selected}
          isRevealed={isRevealed}
          isSolved={!!isSolved}
          isLarge={isPlayed}
          onChoose={choose}
        />
        {/* In the player the feedback sheet says all this; here it sits under the options. */}
        {isPlayed ? null : (
          <InlineFeedback
            wrong={isWrong ? wrongLine(options[last ?? 0]?.feedback ?? '') : ''}
            why={why}
            isSolved={!!isSolved}
          />
        )}
      </ActivityFrame>
    </AnsweredRunScope>
  );
};
