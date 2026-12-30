import { MicrophoneIcon, StopIcon } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { cn } from '../../lib/cn';
import { useRecognition } from '../speech/use-recognition';

interface IInputAnswerProps {
  unit: string;
  value: string;
  isLocked: boolean;
  /** In the lesson player: a bigger box and bigger digits. */
  isLarge: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

/** The answer box, with a microphone where the browser can listen, so an answer can be said. */
export const InputAnswer = ({ unit, value, isLocked, isLarge, onChange, onSubmit }: IInputAnswerProps) => {
  const { status, listen, stop } = useRecognition('en-IN', onChange);
  const isListening = status === 'listening';
  // The microphone goes with the lock, so the listening stops with it.
  useEffect(() => {
    if (isLocked) stop();
  }, [isLocked]);
  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label="Your answer"
        placeholder="Your answer"
        value={value}
        disabled={isLocked}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && onSubmit()}
        className={cn(
          'border border-input bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70',
          isLarge ? 'h-14 w-52 px-4 text-xl' : 'h-11 w-40 px-3 text-base',
        )}
      />
      {unit ? <span className="text-sm text-muted-foreground">{unit}</span> : null}
      {status !== 'unsupported' && !isLocked ? (
        <button
          type="button"
          onClick={isListening ? stop : listen}
          aria-label={isListening ? 'Stop listening' : 'Say your answer'}
          className={cn(
            'flex h-11 w-11 items-center justify-center border border-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isListening
              ? 'bg-primary text-primary-foreground animate-pulse'
              : 'bg-background text-primary hover:bg-primary/10',
          )}
        >
          {isListening ? <StopIcon className="h-4 w-4" weight="fill" /> : <MicrophoneIcon className="h-5 w-5" />}
        </button>
      ) : null}
    </div>
  );
};
