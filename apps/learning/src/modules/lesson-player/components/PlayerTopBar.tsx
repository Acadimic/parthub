import { Button } from '@repo/ui/app';
import { stopSpeech, useSpeech } from '@repo/ui/content';
import { cn } from '@repo/ui/lib';
import { FireIcon, SpeakerHighIcon, StopIcon, XIcon } from '@phosphor-icons/react';
import { useAttemptStore } from '@stores';
import { useEffect } from 'react';

interface IProps {
  /** Screens in the lesson, and the one on screen (its count once the lesson is finished). */
  total: number;
  current: number;
  /** What the speaker reads: the screen's lines, or none on a screen with nothing to read. */
  lines: string[];
  /** Names the screen; the voice stops when it changes, and when the player closes. */
  speechKey: string;
  /** Screens up to this index have been reached and can be gone back to from the strip. */
  reached: number;
  onGoTo: (index: number) => void;
  onClose: () => void;
}

/** Lessons are read in British English, at a calm pace (Manish, 2026-12-28). */
const LESSON_VOICE_LANG = 'en-GB';

/** Past this many screens the strip is one bar; segments that thin stop reading as steps. */
const MAX_SEGMENTS = 16;

/** Close, how far through the lesson, and the speaker that reads the screen aloud. */
export const PlayerTopBar = ({ total, current, lines, speechKey, reached, onGoTo, onClose }: IProps) => {
  const { status, play, stop } = useSpeech(`player:${speechKey}`);
  const isReading = status !== 'idle';
  useEffect(() => stopSpeech, [speechKey]);
  const isSegmented = total <= MAX_SEGMENTS;
  const streak = useAttemptStore((state) => state.summary?.streak ?? 0);
  return (
    <div className="flex items-center gap-2 px-2 pb-2 pt-3 sm:px-4">
      <Button
        isSubtle
        isRound
        aria-label="Close the player"
        className="h-11 w-11 p-0 text-muted-foreground"
        onClick={onClose}
        leftsection={<XIcon weight="bold" className="h-5 w-5" />}
      />
      {/* A group of buttons rather than a progressbar, whose children screen readers do not reach. */}
      <div
        className="flex flex-1 gap-1"
        role={isSegmented ? 'group' : 'progressbar'}
        aria-label={isSegmented ? `Screens, ${current} of ${total}` : 'Progress'}
        aria-valuemin={isSegmented ? undefined : 0}
        aria-valuemax={isSegmented ? undefined : total}
        aria-valuenow={isSegmented ? undefined : current}
      >
        {isSegmented ? (
          // Each segment is a step to go back to; one not reached yet stays shut, so nothing is skipped.
          Array.from({ length: total }, (_unused, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Screen ${index + 1} of ${total}`}
              aria-current={index === current - 1 ? 'step' : undefined}
              disabled={index > reached}
              onClick={() => onGoTo(index)}
              className="group flex flex-1 items-center py-2 disabled:cursor-default"
            >
              <span
                className={cn(
                  'h-2 w-full rounded-full transition-colors group-enabled:group-hover:opacity-80',
                  index < current ? 'bg-primary' : 'bg-muted',
                  index === current - 1 && 'ring-2 ring-primary/30',
                )}
              />
            </button>
          ))
        ) : (
          <span className="h-2 flex-1 rounded-full bg-muted">
            <span
              className="block h-2 rounded-full bg-primary transition-all"
              style={{ width: `${(current / Math.max(total, 1)) * 100}%` }}
            />
          </span>
        )}
      </div>
      {streak ? (
        <span className="flex items-center gap-1 text-sm font-bold text-foreground" aria-label={`${streak}-day streak`}>
          <FireIcon weight="fill" className="h-5 w-5 text-warning" />
          {streak}
        </span>
      ) : null}
      <Button
        isSubtle
        isRound
        aria-label={isReading ? 'Stop reading' : 'Read this screen aloud'}
        aria-pressed={isReading}
        disabled={!lines.length}
        className={cn('h-11 w-11 p-0', isReading ? 'text-primary' : 'text-muted-foreground')}
        onClick={() => (isReading ? stop() : play({ segments: lines, lang: LESSON_VOICE_LANG, audio: '', rate: 0.95 }))}
        leftsection={
          isReading ? (
            <StopIcon weight="fill" className="h-5 w-5" />
          ) : (
            <SpeakerHighIcon weight="bold" className="h-5 w-5" />
          )
        }
      />
    </div>
  );
};
