import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  LightbulbIcon,
  MathOperationsIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import type { IProblem, IRichTextNode } from '@repo/shared/interfaces';
import {
  drawProblemValues,
  evaluateProblemExpression,
  fillProblemText,
  firstProblemValues,
  exploreStopNear,
  formatProblemNumber,
  gradeProblem,
  type IProblemGrade,
  parseProblem,
  type ProblemValues,
} from '@repo/shared/utils';
import { useId, useMemo, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import { ActivityFrame, OUTLINE_PILL, PRIMARY_PILL } from '../activities/ActivityFrame';
import { useAnswerable } from '../answers';
import { MathRender } from '../MathRender';
import { usePlayerQuestion } from '../player';
import { ExploreAnswer } from './ExploreAnswer';
import { InputAnswer } from './InputAnswer';
import { NumberLineAnswer } from './NumberLineAnswer';

/** Text with `$…$` equations, as a problem's prompt, hint and notes are written. */
export const ProblemText = ({ text }: { text: string }) => (
  <>
    {text
      .split(/(\$[^$]+\$)/g)
      .map((part, index) =>
        part.startsWith('$') && part.endsWith('$') && part.length > 2 ? (
          <MathRender key={index} latex={part.slice(1, -1)} />
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
  </>
);

/** After this many wrong tries the answer is offered, so nobody is stuck on one screen. */
const TRIES_BEFORE_ANSWER = 2;

interface IAnsweredProps {
  grade: IProblemGrade;
  tries: number;
  isAnswerShown: boolean;
  why: string;
  values: ProblemValues;
  onShowAnswer: () => void;
}

/** What follows a checked answer: right and why, or not quite and what that answer shows. */
const Feedback = ({ grade, tries, isAnswerShown, why, values, onShowAnswer }: IAnsweredProps) => {
  if (grade.isCorrect || isAnswerShown) {
    return (
      <div
        className="mt-3 border-l-2 border-success bg-success/10 px-3 py-2 text-sm animate-fade-in"
        aria-live="polite"
      >
        <p className="m-0 flex items-center gap-1.5 font-semibold">
          <CheckCircleIcon className="h-4 w-4 text-success" weight="fill" />
          {grade.isCorrect ? 'Right.' : `The answer is ${grade.expected}.`}
        </p>
        {why ? (
          <p className="mb-0 mt-1">
            <ProblemText text={fillProblemText(why, values)} />
          </p>
        ) : null}
      </div>
    );
  }
  return (
    <div className="mt-3 border-l-2 border-warning bg-warning/10 px-3 py-2 text-sm animate-fade-in" aria-live="polite">
      <p className="m-0 flex items-center gap-1.5 font-semibold">
        <WarningCircleIcon className="h-4 w-4" weight="fill" />
        Not quite.
      </p>
      {grade.mistake ? (
        <p className="mb-0 mt-1">
          <ProblemText text={fillProblemText(grade.mistake, values)} />
        </p>
      ) : null}
      {tries >= TRIES_BEFORE_ANSWER ? (
        <button type="button" onClick={onShowAnswer} className={cn(OUTLINE_PILL, 'mt-2')}>
          Show the answer
        </button>
      ) : (
        <p className="mb-0 mt-1 text-muted-foreground">Change your answer and check again.</p>
      )}
    </div>
  );
};

interface IAnswerFieldProps {
  problem: IProblem;
  value: string;
  isLocked: boolean;
  isLarge: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

const AnswerControl = ({ problem, value, isLocked, isLarge, onChange, onSubmit }: IAnswerFieldProps) => {
  if (problem.kind === 'numberline') {
    return <NumberLineAnswer problem={problem} value={value} isLocked={isLocked} onChange={onChange} />;
  }
  if (problem.kind === 'explore') {
    return <ExploreAnswer problem={problem} value={value} isLocked={isLocked} onChange={onChange} />;
  }
  return (
    <InputAnswer
      unit={problem.unit ?? ''}
      value={value}
      isLocked={isLocked}
      isLarge={isLarge}
      onChange={onChange}
      onSubmit={onSubmit}
    />
  );
};

/** Where the learner answers: a point on a line, sliders under a chart, or a box to type in (or speak into). */
const AnswerField = (props: IAnswerFieldProps) => (
  <div className={props.isLarge ? 'mt-5' : 'mt-3'}>
    <AnswerControl {...props} />
  </div>
);

/** The question itself: the biggest text on the screen in the player, body text in reading. */
const ProblemPrompt = ({ text, isLarge }: { text: string; isLarge: boolean }) => (
  <p className={isLarge ? 'text-xl font-semibold leading-8' : 'text-base'}>
    <ProblemText text={text} />
  </p>
);

interface IProblemActionsProps {
  isHintShown: boolean;
  isHintOpen: boolean;
  onHint: () => void;
  hasParams: boolean;
  onRenew: () => void;
}

const ProblemActions = ({ isHintShown, isHintOpen, onHint, hasParams, onRenew }: IProblemActionsProps) => (
  <>
    {isHintShown ? (
      <button type="button" onClick={onHint} aria-expanded={isHintOpen} className={OUTLINE_PILL}>
        <LightbulbIcon className="h-3.5 w-3.5" weight="bold" />
        Hint
      </button>
    ) : null}
    {hasParams ? (
      <button type="button" onClick={onRenew} className={OUTLINE_PILL}>
        <ArrowsClockwiseIcon className="h-3.5 w-3.5" weight="bold" />
        New numbers
      </button>
    ) : null}
  </>
);

interface IProblemInPlayer {
  problem: IProblem;
  values: ProblemValues;
  isReady: boolean;
  /** Grades and records the response; null when there is nothing to grade. */
  check: () => IProblemGrade | null;
  onRetry: () => void;
  /** Shows the answer, given what it is for these numbers. */
  onShow: (expected: string) => void;
}

/**
 * The problem in the lesson player: its Check grades this, and its sheet gives the feedback
 * (`content/player.tsx`). Returns whether the problem is being played.
 */
const useProblemInPlayer = ({ problem, values, isReady, check, onRetry, onShow }: IProblemInPlayer): boolean => {
  const explain = (text: string) => (text ? <ProblemText text={fillProblemText(text, values)} /> : null);
  return usePlayerQuestion(useId(), {
    isReady,
    check: () => {
      const result = check();
      if (result?.isCorrect) return { isCorrect: true, body: explain(problem.why ?? '') ?? 'That is right.' };
      return {
        isCorrect: false,
        body: explain(result?.mistake ?? '') ?? 'Not quite. Check your working and try again.',
      };
    },
    retry: onRetry,
    show: () => {
      const { expected } = gradeProblem(problem, values, '');
      onShow(expected);
      return (
        <>
          The answer is {expected}. {explain(problem.why ?? '')}
        </>
      );
    },
  });
};

interface IProblemPlayProps {
  node: IRichTextNode;
  problem: IProblem;
}

const ProblemPlay = ({ node, problem }: IProblemPlayProps) => {
  const { blockId, report } = useAnswerable(node);
  const [values, setValues] = useState<ProblemValues>(() => firstProblemValues(problem));
  const [response, setResponse] = useState('');
  const [grade, setGrade] = useState<IProblemGrade | null>(null);
  const [tries, setTries] = useState(0);
  const [isHintOpen, setIsHintOpen] = useState(false);
  const [isAnswerShown, setIsAnswerShown] = useState(false);
  const shownAt = useRef(Date.now());
  // Kept once opened, until new numbers make it a new problem.
  const isHintSeen = useRef(false);
  const isDone = !!grade && (grade.isCorrect || isAnswerShown);
  const hasParams = Object.keys(problem.params ?? {}).length > 0;

  const check = (): IProblemGrade | null => {
    if (!response.trim() || isDone) return null;
    const result = gradeProblem(problem, values, response);
    const attempt = tries + 1;
    report({
      blockId,
      answer: { kind: 'problem', values, response },
      try: attempt,
      hintUsed: isHintSeen.current,
      timeMs: Date.now() - shownAt.current,
      isCorrect: result.isCorrect,
    });
    setTries(attempt);
    setGrade(result);
    return result;
  };

  /** The right answer takes the learner's place: in the box, or as the point on the line. */
  const showAnswer = () => {
    const { expected } = gradeProblem(problem, values, '');
    const target = evaluateProblemExpression(problem.answer, values);
    const stop =
      problem.kind === 'explore' && target !== null
        ? exploreStopNear(problem.sliders[0], target, problem.tolerance ?? 0)
        : null;
    setResponse(problem.kind !== 'input' && target !== null ? formatProblemNumber(stop ?? target) : expected);
    setIsAnswerShown(true);
  };

  const isPlayed = useProblemInPlayer({
    problem,
    values,
    isReady: !!response.trim() && !isDone && !grade,
    check,
    onRetry: () => setGrade(null),
    onShow: (expected) => {
      setGrade((current) => current ?? { isCorrect: false, expected, mistake: '' });
      showAnswer();
    },
  });

  const change = (next: string) => {
    // A solved or shown problem is closed: a late spoken answer must not reopen it.
    if (isAnswerShown || grade?.isCorrect) return;
    setResponse(next);
    if (grade && !grade.isCorrect) setGrade(null);
  };

  /** New numbers are a new problem: a fresh first try, which is what practice is. */
  const renew = () => {
    setValues(drawProblemValues(problem));
    setResponse('');
    setGrade(null);
    setTries(0);
    setIsHintOpen(false);
    isHintSeen.current = false;
    setIsAnswerShown(false);
    shownAt.current = Date.now();
  };

  return (
    <ActivityFrame
      isBare={isPlayed}
      icon={MathOperationsIcon}
      title="Problem"
      actions={
        <ProblemActions
          isHintShown={!!problem.hint && !isDone}
          isHintOpen={isHintOpen}
          onHint={() => {
            isHintSeen.current = true;
            setIsHintOpen((open) => !open);
          }}
          hasParams={hasParams}
          onRenew={renew}
        />
      }
    >
      <ProblemPrompt text={fillProblemText(problem.prompt, values)} isLarge={isPlayed} />
      {problem.hint && isHintOpen && !isDone ? (
        <p className="mt-2 border-l-2 border-warning bg-warning/10 px-3 py-2 text-sm animate-fade-in">
          <ProblemText text={fillProblemText(problem.hint, values)} />
        </p>
      ) : null}
      <AnswerField
        problem={problem}
        value={response}
        isLocked={isDone}
        isLarge={isPlayed}
        onChange={change}
        onSubmit={() => !isPlayed && check()}
      />
      {!isDone && !isPlayed ? (
        <button
          type="button"
          onClick={() => check()}
          disabled={!response.trim()}
          className={cn(PRIMARY_PILL, 'mt-3 h-10 px-5')}
        >
          Check
        </button>
      ) : null}
      {grade && !isPlayed ? (
        <Feedback
          grade={grade}
          tries={tries}
          isAnswerShown={isAnswerShown}
          why={problem.why ?? ''}
          values={values}
          onShowAnswer={showAnswer}
        />
      ) : null}
    </ActivityFrame>
  );
};

export interface IProblemCardProps {
  node: IRichTextNode;
  spec: string;
}

/**
 * A problem block: the learner does something — types a value, places a point — checks it, and
 * gets feedback while the reasoning is still on screen. A broken spec shows what is wrong with it,
 * as a play block does, rather than an empty card.
 */
export const ProblemCard = ({ node, spec }: IProblemCardProps) => {
  const parsed = useMemo(() => parseProblem(spec), [spec]);
  if (!parsed.isValid) {
    return (
      <div className="my-4 border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
        This problem cannot be shown: {parsed.errors.join(' ')}
      </div>
    );
  }
  // Keyed by spec, so an edit in the editor's preview starts the problem afresh.
  return <ProblemPlay key={spec} node={node} problem={parsed.problem} />;
};
