import { Button } from '@repo/ui/app';
import { cn } from '@repo/ui/lib';
import { DAILY_GOALS, useDailyGoal } from '@hooks/daily-goal.hook';
import { ArrowCounterClockwiseIcon, LightningIcon } from '@phosphor-icons/react';
import { type IDueSkill, type IProgressSummary, MASTERY_LABELS, skillLabel } from '@repo/shared/utils';
import { useSelectorStore } from '@stores';
import { useRouter } from 'next/router';

const RING_RADIUS = 26;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** Today's goal as a ring of lessons, XP earned, and the goal to change in one tap. */
const GoalCard = ({ summary }: { summary: IProgressSummary | null }) => {
  const { goal, setGoal } = useDailyGoal();
  const done = summary?.lessonsToday ?? 0;
  const share = Math.min(1, done / goal);
  const isMet = done >= goal;
  return (
    <section className="flex flex-col gap-4 border border-border bg-card p-5" aria-label="Today's goal">
      <div className="flex items-center gap-4">
        <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`${done} of ${goal} lessons today`}>
          <circle cx="32" cy="32" r={RING_RADIUS} fill="none" strokeWidth="8" className="stroke-muted" />
          <circle
            cx="32"
            cy="32"
            r={RING_RADIUS}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${share * RING_LENGTH} ${RING_LENGTH}`}
            transform="rotate(-90 32 32)"
            className={cn('transition-all duration-500', isMet ? 'stroke-success' : 'stroke-primary')}
          />
        </svg>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-base font-semibold text-foreground">
            {isMet ? 'Goal met today' : `${done} of ${goal} ${goal === 1 ? 'lesson' : 'lessons'} today`}
          </span>
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            <LightningIcon weight="fill" className="h-4 w-4 text-warning" />
            {summary?.xpToday ?? 0} XP today
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2" role="group" aria-label="Daily goal">
        <span className="text-xs text-muted-foreground">Goal</span>
        {DAILY_GOALS.map((value) => (
          <Button
            key={value}
            isSecondary={value !== goal}
            aria-pressed={value === goal}
            className="h-8 min-w-9 px-2 text-xs"
            onClick={() => setGoal(value)}
          >
            {value}
          </Button>
        ))}
        <span className="text-xs text-muted-foreground">a day</span>
      </div>
    </section>
  );
};

/** Opens the lesson a skill was last practised in, in the learning view. */
const useOpenLesson = () => {
  const { push } = useRouter();
  return (skill: IDueSkill) => {
    const selector = useSelectorStore.getState();
    selector.setSelectedCourseId(skill.course);
    selector.setSelectedCourseModuleId(skill.courseModule);
    selector.setSelectedMaterialId(skill.material);
    selector.removeSelectedTestPaperId();
    selector.setSelectedLessonPageIndex(0);
    void push(`/courses/${skill.course}/modules`);
  };
};

/** Skills due for review, weakest first, each a tap away from the lesson that practises it. */
const ReviewCard = ({ skills }: { skills: IDueSkill[] }) => {
  const open = useOpenLesson();
  return (
    <section className="flex flex-col gap-3 border border-border bg-card p-5" aria-label="Review">
      <span className="flex items-center gap-2 text-base font-semibold text-foreground">
        <ArrowCounterClockwiseIcon weight="bold" className="h-5 w-5 text-primary" />
        {skills.length
          ? `${skills.length} ${skills.length === 1 ? 'skill' : 'skills'} to review`
          : 'Nothing to review yet'}
      </span>
      {skills.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {skills.map((skill) => (
            <li key={`${skill.course}:${skill.skill}`} className="flex items-center gap-3 py-2">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium text-foreground">{skillLabel(skill.skill)}</span>
                <span className="text-xs text-muted-foreground">{MASTERY_LABELS[skill.level]}</span>
              </span>
              <Button isSecondary className="h-8 px-3 text-xs" onClick={() => open(skill)}>
                Practise
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Skills you practise come back here a day or more later, so they stick.
        </p>
      )}
    </section>
  );
};

/** The learner's day at a glance: the goal, and what to review (LEARN_BY_DOING §6, §8). */
export const TodayCards = ({ summary }: { summary: IProgressSummary | null }) => (
  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
    <GoalCard summary={summary} />
    <ReviewCard skills={summary?.dueSkills ?? []} />
  </div>
);
