import { Button } from '@repo/ui/app';
import { ArrowLeftIcon } from '@phosphor-icons/react';

interface IProps {
  /** The screen has a question waiting: Check it (once it is ready) or Skip; otherwise Continue. */
  hasQuestion: boolean;
  isReady: boolean;
  canGoBack: boolean;
  onBack: () => void;
  onCheck: () => void;
  onNext: () => void;
}

/** The bar under a screen: Back, then the one move forward — Check or Continue — and Skip. */
export const PlayerActions = ({ hasQuestion, isReady, canGoBack, onBack, onCheck, onNext }: IProps) => (
  <div className="border-t border-border px-4 pb-5 pt-3">
    <div className="mx-auto flex w-full max-w-[600px] flex-col gap-1">
      <div className="flex gap-2">
        <Button
          isSecondary
          aria-label="Back to the previous screen"
          className="h-12 w-12 shrink-0 p-0"
          disabled={!canGoBack}
          onClick={onBack}
          leftsection={<ArrowLeftIcon weight="bold" className="h-5 w-5" />}
        />
        {hasQuestion ? (
          <Button isFull className="h-12 text-base" disabled={!isReady} onClick={onCheck}>
            Check
          </Button>
        ) : (
          <Button isFull className="h-12 text-base" onClick={onNext}>
            Continue
          </Button>
        )}
      </div>
      {hasQuestion ? (
        <Button isSubtle isFull className="h-10 text-muted-foreground" onClick={onNext}>
          Skip
        </Button>
      ) : null}
    </div>
  </div>
);
