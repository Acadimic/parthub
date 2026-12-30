import { Button, Link } from '@repo/ui/app';
import { Skeleton } from '@repo/ui/core';
import { useLoadOnce, useRequest } from '@repo/ui/hooks';
import { cn } from '@repo/ui/lib';
import { Container } from '@components/others';
import { SectionHeading } from '@components/app/sections';
import { getCurrentStreak, useActivity } from '@hooks/activity.hook';
import { TodayCards } from './TodayCards';
import { useCourse } from '@hooks/course.hook';
import { CourseCard } from '@modules/courses/components/CourseCard';
import { FireIcon } from '@phosphor-icons/react';
import {
  type ICourse,
  useAttemptStore,
  useCourseLookups,
  useCourseStore,
  useSelectedUser,
  useStandardLookups,
} from '@stores';
import { getCourseItemsCount } from '@utils/helpers';
import { useEffect, useMemo } from 'react';

interface IStarted {
  course: ICourse;
  done: number;
  total: number;
  lastAt: string;
}

/** Courses the learner has finished something in, most recently active first. */
const useStartedCourses = (): IStarted[] => {
  const { getCourses, getCompletedModules } = useCourseLookups();
  const completed = getCompletedModules().filter((row) => row.isCompleted);
  return getCourses()
    .flatMap((course) => {
      const rows = completed.filter((row) => row.course === course._id);
      if (!rows.length) return [];
      const lastAt = rows.reduce((latest, row) => {
        const at = row.updatedAt ?? row.createdAt ?? '';
        return at > latest ? at : latest;
      }, '');
      return [{ course, done: rows.length, total: getCourseItemsCount(course), lastAt }];
    })
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
};

/** The one big way back in: the course last worked on, how far along it is, and Continue. */
const ContinueCard = ({ started }: { started: IStarted }) => {
  const { openCourse } = useCourse();
  const percent = started.total ? Math.min(100, Math.round((started.done / started.total) * 100)) : 0;
  return (
    <div className="flex flex-col gap-5 bg-primary p-6 text-primary-foreground md:flex-row md:items-end md:justify-between md:p-8">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-xs font-bold uppercase tracking-caps opacity-80">Continue</span>
        <h2 className="text-2xl font-bold md:text-3xl">{started.course.name}</h2>
        <div className="flex items-center gap-3">
          {/* A course whose size is not recorded still says how much is done, with no bar to fill. */}
          {started.total ? (
            <span className="h-2 w-40 bg-primary-foreground/25">
              <span className="block h-2 bg-primary-foreground" style={{ width: `${percent}%` }} />
            </span>
          ) : null}
          <span className="text-sm opacity-90">
            {started.total ? `${started.done} of ${started.total} done` : `${started.done} done`}
          </span>
        </div>
      </div>
      <Button
        isSecondary
        className="h-12 px-8 text-base text-foreground"
        onClick={() => openCourse(started.course._id)}
      >
        Continue
      </Button>
    </div>
  );
};

/** The top card: a placeholder while loading, then Continue, or a first course to pick. */
const WayBackIn = ({ isSettled, started }: { isSettled: boolean; started: IStarted | null }) => {
  if (!isSettled) return <Skeleton height={144} className="w-full" />;
  if (started) return <ContinueCard started={started} />;
  return (
    <div className="flex flex-col items-start gap-4 border border-border bg-card p-6">
      <h2 className="text-xl font-bold text-foreground">Pick your first course</h2>
      <p className="text-sm text-muted-foreground">Short lessons where you learn by doing, one step at a time.</p>
      <Link href="/courses">Browse courses</Link>
    </div>
  );
};

const StreakPill = ({ days }: { days: number }) => (
  <span
    className={cn(
      'flex items-center gap-1.5 border border-border px-3 py-1.5 text-sm font-semibold',
      days ? 'text-foreground' : 'text-muted-foreground',
    )}
  >
    <FireIcon weight="fill" className={cn('h-5 w-5', days ? 'text-warning' : 'text-muted-foreground')} />
    {days ? `${days}-day streak` : 'Start a streak today'}
  </span>
);

/**
 * Published courses grouped by their first standard — Spanish, Programming, Class IV — one
 * scrolling row each, the way a path groups its courses. Biggest groups first.
 */
const PathRows = ({ progressById }: { progressById: Record<string, number> }) => {
  const { getCourses } = useCourseLookups();
  const { getStandardById } = useStandardLookups();
  const courses = getCourses();
  const rows = useMemo(() => {
    const byStandard = new Map<string, ICourse[]>();
    courses.forEach((course) => {
      const name = getStandardById(course.standards?.[0] ?? '')?.name ?? 'More courses';
      byStandard.set(name, [...(byStandard.get(name) ?? []), course]);
    });
    return [...byStandard.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [courses, getStandardById]);

  return (
    <div className="flex flex-col gap-10">
      {rows.map(([subject, courses]) => (
        <section key={subject} className="flex flex-col gap-4" aria-label={subject}>
          <h3 className="text-lg font-semibold text-foreground">{subject}</h3>
          <div className="-mx-4 flex snap-x gap-5 overflow-x-auto px-4 pb-2">
            {courses.map((course) => (
              <div key={course._id} className="w-72 shrink-0 snap-start">
                <CourseCard course={course} progress={progressById[course._id] ?? null} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

/**
 * Home for a signed-in learner (BRILLIANT_COURSES.md §5b): the way back in first, then their
 * streak, their courses, and the catalogue as rows by subject. A visitor keeps the landing page.
 */
export const LearnerHome = () => {
  const selectedUser = useSelectedUser();
  const { loadCompletedModules } = useCourseLookups();
  const { days } = useActivity();
  const summary = useAttemptStore((state) => state.summary);
  useLoadOnce(useAttemptStore, 'summary', (state) => state.loadSummary);
  const started = useStartedCourses();
  const courses = useLoadOnce(useCourseStore, 'courses', (state) => state.loadCourses);
  const completed = useRequest(useCourseStore, 'completedModules');
  // Until both answers are in, nobody can say whether this learner has started a course.
  const isSettled =
    (courses.isLoaded || courses.isFailed) &&
    (!!selectedUser?.isLoadedCompletedModules || completed.isLoaded || completed.isFailed);

  useEffect(() => {
    if (selectedUser && !selectedUser.isLoadedCompletedModules) loadCompletedModules();
  }, [selectedUser?._id]);

  const progressById = Object.fromEntries(
    started.map((row) => [row.course._id, row.total ? Math.min(100, (row.done / row.total) * 100) : 0]),
  );
  const firstName = selectedUser?.name?.split(/\s+/)[0] ?? '';

  return (
    <Container>
      <div className="flex flex-col gap-12 py-8 md:py-12">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-foreground md:text-3xl">
              {firstName ? `Welcome back, ${firstName}` : 'Welcome back'}
            </h1>
            {/* The server's streak counts answers too, in the learner's timezone; until it arrives, the local one. */}
            <StreakPill days={summary?.streak ?? getCurrentStreak(days)} />
          </div>
          <WayBackIn isSettled={isSettled} started={started[0] ?? null} />
        </div>
        <TodayCards summary={summary} />
        {started.length > 1 ? (
          <section className="flex flex-col gap-5">
            <SectionHeading
              eyebrow="Your courses"
              title="Keep going"
              subtitle="The other courses you have started, most recent first."
              action={{ label: 'Your activity', href: '/activity' }}
            />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {started.slice(1, 4).map((row) => (
                <CourseCard key={row.course._id} course={row.course} progress={progressById[row.course._id] ?? 0} />
              ))}
            </div>
          </section>
        ) : null}
        <section className="flex flex-col gap-6">
          <SectionHeading
            eyebrow="Explore"
            title="Learning paths"
            subtitle="Short lessons where you learn by doing."
            action={{ label: 'Full catalogue', href: '/courses' }}
          />
          <PathRows progressById={progressById} />
        </section>
      </div>
    </Container>
  );
};
