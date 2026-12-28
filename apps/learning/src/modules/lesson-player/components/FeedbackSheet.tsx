import { Button } from '@repo/ui/app';
import { cn } from '@repo/ui/lib';
import { CheckCircleIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { type ReactNode } from 'react';

/** Right, not right, or the answer shown after asking for it. */
export type SheetTone = 'right' | 'wrong' | 'shown';

interface IProps {
  tone: SheetTone;
  body: ReactNode;
  /** After two wrong tries the learner may ask to see the answer. */
  canShow: boolean;
  onContinue: () => void;
  onRetry: () => void;
  onShow: () => void;
}

const TITLES: Record<SheetTone, string> = { right: 'Correct!', wrong: 'Not quite', shown: 'Here is how' };

/**
 * What a check found, sliding up over the action bar while the question is still on screen: the
 * explanation when right, the note on this mistake when not, then the one move that comes next.
 */
export const FeedbackSheet = ({ tone, body, canShow, onContinue, onRetry, onShow }: IProps) => {
  const isWrong = tone === 'wrong';
  return (
    <div
      role="status"
      className={cn(
        'border-t-4 px-4 pb-6 pt-5 animate-in slide-in-from-bottom-4 fade-in duration-200 motion-reduce:animate-none',
        isWrong ? 'border-warning bg-warning/15' : 'border-success bg-success/15',
      )}
    >
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-3">
        <p className="flex items-center gap-2 text-xl font-bold text-foreground">
          {isWrong ? (
            <WarningCircleIcon weight="fill" className="h-7 w-7 text-warning" />
          ) : (
            <CheckCircleIcon weight="fill" className="h-7 w-7 text-success" />
          )}
          {TITLES[tone]}
        </p>
        {body ? <div className="text-base leading-7 text-foreground [&_p]:my-1">{body}</div> : null}
        {isWrong ? (
          <div className="flex gap-3">
            <Button isSecondary isFull className="h-12 text-base" onClick={onRetry}>
              Try again
            </Button>
            {canShow ? (
              <Button isFull className="h-12 text-base" onClick={onShow}>
                Show me
              </Button>
            ) : null}
          </div>
        ) : (
          <Button isFull className="h-12 text-base" onClick={onContinue} autoFocus>
            Continue
          </Button>
        )}
      </div>
    </div>
  );
};
