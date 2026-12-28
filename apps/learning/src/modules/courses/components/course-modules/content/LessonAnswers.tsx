import { AnswerReporter, type IAnswerEvent } from '@repo/ui/content';
import { type IMaterial, useAttemptStore } from '@stores';
import { type ReactNode, useCallback, useEffect } from 'react';

interface IProps {
  courseId: string;
  courseModuleId: string;
  material: IMaterial;
  children: ReactNode;
}

const flush = () => void useAttemptStore.getState().flush();

/**
 * Files every answer given inside a lesson under its course, module and lesson, and sends them
 * when the learner moves on or leaves the page, so nothing answered is lost to a closed tab.
 */
export const LessonAnswers = ({ courseId, courseModuleId, material, children }: IProps) => {
  const onAnswer = useCallback(
    (event: IAnswerEvent) =>
      useAttemptStore
        .getState()
        .addAnswer({ course: courseId, courseModule: courseModuleId, material: material._id }, event),
    [courseId, courseModuleId, material._id],
  );

  useEffect(() => {
    const { loadCourseAttempts, loadMastery, loadSummary } = useAttemptStore.getState();
    void loadCourseAttempts(courseId);
    void loadMastery(courseId);
    void loadSummary();
  }, [courseId]);

  useEffect(() => {
    // A hidden tab is still alive, so it sends the usual way (fresh token, retries); only a page
    // that is going away sends with `keepalive`.
    const onHide = () => document.visibilityState === 'hidden' && void flush();
    const onLeave = () => useAttemptStore.getState().flushOnLeave();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onLeave);
      flush();
    };
  }, [material._id]);

  return (
    <AnswerReporter doc={material.content?.doc ?? null} onAnswer={onAnswer}>
      {children}
    </AnswerReporter>
  );
};
