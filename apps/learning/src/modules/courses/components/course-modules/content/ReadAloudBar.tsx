import { cn } from '@repo/ui/lib';
import { useSpeech } from '@repo/ui/content';
import { StorageKey } from '@enums';
import { HeadphonesIcon, PauseIcon, SpeakerHighIcon } from '@phosphor-icons/react';
import { type IRichText } from '@repo/shared/interfaces';
import { listAnswerableBlocks, speechLinesOf } from '@repo/shared/utils';
import { useEffect, useMemo, useState } from 'react';

interface IProps {
  /** The topic on screen; its key restarts listening when the page turns. */
  pageKey: string;
  content: IRichText;
  /** BCP-47; the voice the device picks for it. */
  lang: string;
  /** Turns to the next topic, used by Listen when a topic has nothing to answer. */
  onDone: () => void;
  isLastPage: boolean;
}

/** Calm by default (0.95×), slower, or brisker. */
const RATES = [0.95, 0.8, 1.15] as const;

const readListenMode = (): boolean => {
  try {
    return localStorage.getItem(StorageKey.READER_LISTEN_MODE) === '1';
  } catch {
    return false;
  }
};

const PILL =
  'inline-flex h-8 items-center gap-1.5 border border-border bg-background px-3 text-xs font-semibold transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/**
 * Voice for a lesson topic (LEARN_BY_DOING §9). "Read aloud" reads the topic on screen once, the
 * equations as words. "Listen" reads every topic as it opens and turns the page by itself, except
 * where there is something to answer: there it waits for the learner.
 */
export const ReadAloudBar = ({ pageKey, content, lang, onDone, isLastPage }: IProps) => {
  const { status, segment, playToEnd, stop } = useSpeech(`reader:${pageKey}`);
  const [isListenMode, setIsListenMode] = useState(false);
  const [rateIndex, setRateIndex] = useState(0);
  const lines = useMemo(() => speechLinesOf(content.doc.content ?? []), [content]);
  const hasQuestion = useMemo(() => listAnswerableBlocks(content.doc).length > 0, [content]);
  const isBusy = status !== 'idle';

  useEffect(() => setIsListenMode(readListenMode()), []);

  const read = async (isAutomatic: boolean) => {
    if (!lines.length) return;
    // Only a reading that ran to its end turns the page: a pause, a page turn or another speaker
    // starting all end it as interrupted.
    const outcome = await playToEnd({ segments: lines, lang, audio: '', rate: RATES[rateIndex] });
    if (isAutomatic && outcome === 'finished' && !hasQuestion && !isLastPage) onDone();
  };

  useEffect(() => {
    if (isListenMode) void read(true);
    return stop;
  }, [pageKey, isListenMode]);

  const toggleListen = () => {
    const next = !isListenMode;
    try {
      localStorage.setItem(StorageKey.READER_LISTEN_MODE, next ? '1' : '0');
    } catch {
      // Private windows refuse storage; the mode then lasts only this visit.
    }
    setIsListenMode(next);
  };

  if (!lines.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5 print:hidden">
      <button type="button" onClick={isBusy ? stop : () => void read(false)} className={PILL} aria-pressed={isBusy}>
        {isBusy ? (
          <PauseIcon weight="fill" className="h-4 w-4" />
        ) : (
          <SpeakerHighIcon weight="bold" className="h-4 w-4" />
        )}
        {isBusy ? 'Pause' : 'Read aloud'}
      </button>
      <button
        type="button"
        onClick={toggleListen}
        aria-pressed={isListenMode}
        title="Read every topic as it opens"
        className={cn(PILL, isListenMode && 'border-primary bg-primary/10 text-primary')}
      >
        <HeadphonesIcon weight="bold" className="h-4 w-4" />
        Listen
      </button>
      <button
        type="button"
        onClick={() => setRateIndex((index) => (index + 1) % RATES.length)}
        aria-label="Reading speed"
        className={PILL}
      >
        {RATES[rateIndex]}×
      </button>
      {isBusy && segment >= 0 ? (
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" aria-live="polite">
          {lines[segment]}
        </span>
      ) : null}
    </div>
  );
};
