import { type ILessonPage } from '@interfaces';
import { CodeRunScope, PlayerScope, RichTextView } from '@repo/ui/content';
import { CollectionType, LessonViewMode } from '@enums';
import { useCourse } from '@hooks/course.hook';
import { useLessonReader } from '@hooks/lesson-reader.hook';
import { AttachmentContent } from '@modules/courses/components/course-modules/content/AttachmentContent';
import { speechLinesOf } from '@repo/shared/utils';
import { type IMaterial, useAttemptStore, useCourseStore, useSelectorLookups, useSelectorStore } from '@stores';
import { getItemName } from '@utils/helpers';
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FeedbackSheet, type SheetTone } from './components/FeedbackSheet';
import { PlayerFinish } from './components/PlayerFinish';
import { PlayerTopBar } from './components/PlayerTopBar';
import { PlayerActions } from './components/PlayerActions';
import { useScreenQuestions } from './use-screen-questions';

interface IProps {
  material: IMaterial;
}

interface ISheet {
  tone: SheetTone;
  body: ReactNode;
}

/** After this many wrong tries at one question, the learner may ask to see the answer. */
const TRIES_BEFORE_SHOW = 2;

const noop = () => undefined;

/**
 * A lesson played one screen at a time, full screen (BRILLIANT_COURSES.md §4b): each topic is a
 * screen, its questions wait for the big Check, a sheet says what the check found, and Continue
 * moves on. A screen with nothing to answer has Continue straight away. Nothing blocks: Skip is
 * always there. The last screen leads to a finish screen and marks the lesson complete.
 */
/** An attachment as a screen of its own; the player plays no other kind of non-topic page. */
const AttachmentScreen = ({ page }: { page: ILessonPage }) =>
  page.kind === 'attachment' ? (
    <div className="mx-auto h-full w-full max-w-[960px] px-4 pb-6 pt-2">
      <AttachmentContent attachment={page.attachment} isFullScreen={false} onFullScreenChange={noop} />
    </div>
  ) : null;

export const LessonPlayer = ({ material }: IProps) => {
  const { pages, page, pageIndex, isLastPage, goToPage, nextItem } = useLessonReader(material);
  const { selectedCourseId, selectedCourseModuleId, setLessonViewMode } = useSelectorLookups();
  const { selectAdjacentItem } = useCourse();
  const { registry, list, get } = useScreenQuestions();
  const [solved, setSolved] = useState<string[]>([]);
  const [sheet, setSheet] = useState<ISheet | null>(null);
  const [tries, setTries] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  // The furthest screen reached in this visit: the strip can go back to any screen up to it.
  const [reached, setReached] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  const scroller = useRef<HTMLDivElement>(null);
  const scrollerHeight = useRef(0);

  const screenKey = `${material._id}:${page?.key ?? 'none'}`;
  const current = list.find((entry) => !solved.includes(entry.id));
  const lines = useMemo(
    () => (page?.kind === 'section' && !isFinished ? speechLinesOf(page.content.doc.content ?? []) : []),
    [page, isFinished],
  );

  // The sheet takes more room than the action bar: keep the bottom of the screen where it was, so
  // the answer just checked stays in sight above the feedback.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !scrollerHeight.current) return;
    element.scrollTop += scrollerHeight.current - element.clientHeight;
    scrollerHeight.current = element.clientHeight;
  }, [sheet]);

  /** The screen's height before the sheet changes it, so the effect above can keep its bottom. */
  const openSheet = (next: ISheet) => {
    scrollerHeight.current = scroller.current?.clientHeight ?? 0;
    setSheet(next);
  };

  // A new screen, or a new lesson, starts clean.
  useEffect(() => {
    setSolved([]);
    setSheet(null);
    setTries(0);
    scrollerHeight.current = 0;
  }, [screenKey]);
  useEffect(() => {
    setIsFinished(false);
    setStartedAt(Date.now());
    setReached(0);
  }, [material._id]);
  useEffect(() => {
    setReached((furthest) => Math.max(furthest, pageIndex));
  }, [pageIndex]);

  useEffect(() => {
    if (page) useCourseStore.getState().markLessonPageViewed(material._id, page.key);
  }, [screenKey]);

  // The course view behind stays mounted; while the player is open nothing in it can take focus,
  // and Escape closes the player wherever focus has fallen (a screen change drops it to the body).
  // Focus moves into the player as it opens: the page behind goes inert and would drop it to the body.
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current?.focus();
  }, []);

  useEffect(() => {
    const app = document.getElementById('__next');
    app?.setAttribute('inert', '');
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') useSelectorStore.getState().setLessonViewMode(LessonViewMode.READER);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      app?.removeAttribute('inert');
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const finish = () => {
    setIsFinished(true);
    setReached(pages.length - 1);
    if (!selectedCourseId || !selectedCourseModuleId) return;
    const key = { course: selectedCourseId, courseModule: selectedCourseModuleId, collectionItem: material._id };
    // The summary is read after both the completion and the answers are saved, so the finish
    // screen's streak and goal count this lesson.
    void Promise.all([
      useCourseStore.getState().completeCourseModuleItem(key, CollectionType.MATERIAL),
      useAttemptStore.getState().flush(),
    ]).then(() => useAttemptStore.getState().loadSummary());
  };

  const nextScreen = () => (isLastPage ? finish() : goToPage(pageIndex + 1));

  /** Back to a screen already seen, from the Back button or the strip; it opens with its own answers. */
  const goToScreen = (index: number) => {
    setIsFinished(false);
    goToPage(index);
  };

  const check = () => {
    const question = current && get(current.id);
    if (!question) return;
    const verdict = question.check();
    setTries((count) => count + 1);
    openSheet({ tone: verdict.isCorrect ? 'right' : 'wrong', body: verdict.body });
  };

  /** Past a right (or shown) answer: the next question on this screen, else the next screen. */
  const carryOn = () => {
    const done = current ? [...solved, current.id] : solved;
    setSolved(done);
    setSheet(null);
    setTries(0);
    if (!list.some((entry) => !done.includes(entry.id))) nextScreen();
  };

  const retry = () => {
    const question = current && get(current.id);
    question?.retry();
    setSheet(null);
  };

  const show = () => {
    const question = current && get(current.id);
    if (question) openSheet({ tone: 'shown', body: question.show() });
  };

  const close = () => setLessonViewMode(LessonViewMode.READER);

  const goNextLesson = () => {
    if (selectedCourseId) selectAdjacentItem(selectedCourseId, 1, 0);
  };

  const replay = () => {
    setIsFinished(false);
    setStartedAt(Date.now());
    goToPage(0);
  };

  if (typeof document === 'undefined') return null;

  let action: ReactNode = null;
  if (sheet) {
    action = (
      <FeedbackSheet
        tone={sheet.tone}
        body={sheet.body}
        canShow={tries >= TRIES_BEFORE_SHOW}
        onContinue={carryOn}
        onRetry={retry}
        onShow={show}
      />
    );
  } else if (!isFinished) {
    action = (
      <PlayerActions
        hasQuestion={!!current}
        isReady={!!current?.question.isReady}
        canGoBack={pageIndex > 0}
        onBack={() => goToScreen(pageIndex - 1)}
        onCheck={check}
        onNext={nextScreen}
      />
    );
  }

  let body: ReactNode = null;
  if (isFinished && selectedCourseId) {
    body = (
      <PlayerFinish
        courseId={selectedCourseId}
        material={material}
        startedAt={startedAt}
        nextName={nextItem ? getItemName(nextItem) : ''}
        onNext={goNextLesson}
        onReplay={replay}
        onReadAll={() => setLessonViewMode(LessonViewMode.FULL)}
      />
    );
  } else if (page?.kind === 'section') {
    body = (
      <div className="mx-auto w-full max-w-[640px] px-5 pb-10 pt-4">
        <PlayerScope registry={registry}>
          <CodeRunScope>
            <RichTextView value={page.content} className="text-base leading-8" />
          </CodeRunScope>
        </PlayerScope>
      </div>
    );
  } else if (page) {
    body = <AttachmentScreen page={page} />;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background text-foreground outline-none"
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={material.name}
    >
      <PlayerTopBar
        total={pages.length}
        current={isFinished ? pages.length : pageIndex + 1}
        lines={lines}
        speechKey={screenKey}
        reached={reached}
        onGoTo={goToScreen}
        onClose={close}
      />
      {/* Keyed by screen, so each one opens at its top with its own question state. */}
      <div
        key={isFinished ? 'finish' : screenKey}
        ref={scroller}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto"
      >
        {body}
      </div>
      {action}
    </div>,
    document.body,
  );
};
