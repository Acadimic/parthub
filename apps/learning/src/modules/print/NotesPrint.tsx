import { PrintClosing, PrintDocHeader, PrintNotesCover, PrintShell, PrintSheet } from '@repo/ui/print';
import { RichTextView } from '@repo/ui/content';
import { useRequest } from '@repo/ui/hooks';
import { BlankState } from '@components/others';
import { richTextOfCards } from '@repo/shared/utils';
import { countCards, groupNotesByLevel } from '@modules/notes/notes';
import { type ICourse, useNotesStore } from '@stores';
import { useRouter } from 'next/router';
import { useEffect, useMemo, useState } from 'react';
import { buildEyebrow, closePrintTab, getPrintCourseUrl, loadEnrolledCourse, toErrorMessage } from './print-data';

/**
 * A course's quick revision as an A4 printout: the cover, then every level with each lesson's cards
 * under its name, then the closing panel — the course printout's frame around the notes.
 */
export const NotesPrint = ({ courseId }: { courseId: string }) => {
  const { push } = useRouter();
  const notes = useNotesStore((state) => state.notesByCourse[courseId]);
  const [course, setCourse] = useState<ICourse | null>(null);
  const [error, setError] = useState('');
  // `run` keeps a failed load in the request slice rather than rejecting, so it is read from there.
  const notesRequest = useRequest(useNotesStore, 'notes');
  const levels = useMemo(() => groupNotesByLevel(notes ?? []), [notes]);

  useEffect(() => {
    if (!courseId) return;
    Promise.all([loadEnrolledCourse(courseId), useNotesStore.getState().loadNotes(courseId)])
      .then(([enrolled]) => setCourse(enrolled.course))
      .catch((reason: unknown) => setError(toErrorMessage(reason)));
  }, [courseId]);

  const failure =
    error || (notesRequest.isFailed && !notes ? notesRequest.error || 'The notes could not be loaded.' : '');
  if (failure) return <BlankState label="Could not print this" description={failure} className="py-24" />;

  const title = course ? `${course.name}: quick revision` : 'Quick revision';
  const lessonCount = levels.reduce((sum, level) => sum + level.lessons.length, 0);
  return (
    <PrintShell
      documentTitle={title}
      footer={title}
      isLoaded={!!notes && !!course}
      onClose={() => closePrintTab(() => push(`/courses/${courseId}/notes`))}
      controls={<span className="text-xs text-muted-foreground">Every formula and key point, level by level.</span>}
    >
      {course && notes ? (
        <>
          <PrintNotesCover
            courseName={course.name}
            thumbnail={course.thumbnail ?? ''}
            eyebrow={buildEyebrow('Quick revision', course)}
            stats={[
              { value: levels.length, label: 'Levels' },
              { value: lessonCount, label: 'Lessons' },
              { value: countCards(notes), label: 'Cards' },
            ]}
            surface="print"
          />
          {levels.map((level, index) => (
            // Each level opens a page of its own, under the header a course printout's module has.
            <PrintSheet key={level.key} isNewPage>
              <PrintDocHeader
                eyebrow={`${level.label} · Quick revision`}
                title={level.name}
                stats={[
                  { value: level.lessons.length, label: 'Lessons' },
                  { value: countCards(level.lessons), label: 'Cards' },
                ]}
                size="large"
              />
              <div className="mt-7 flex flex-col gap-7">
                {level.lessons.map((lesson) => (
                  <section key={lesson.material}>
                    <h3 className="mb-2 border-b border-border pb-1.5 text-[12pt] font-bold break-after-avoid">
                      {lesson.name}
                    </h3>
                    <RichTextView value={richTextOfCards(lesson.cards)} />
                  </section>
                ))}
              </div>
              {/* On the last level's page, not a sheet of its own: no empty block, no extra page. */}
              {index === levels.length - 1 ? <PrintClosing courseUrl={getPrintCourseUrl(course)} /> : null}
            </PrintSheet>
          ))}
        </>
      ) : null}
    </PrintShell>
  );
};
