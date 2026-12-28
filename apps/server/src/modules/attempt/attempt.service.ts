import { getTransformedBaseFields } from '@database/base.transform';
import { CourseService } from '@modules/course/course.service';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type AttemptDto } from '@repo/shared/contracts';
import { type AttemptAnswer, type ISkillMastery } from '@repo/shared/interfaces';
import {
  computeMastery,
  currentStreakOf,
  dayKeyIn,
  daysBetweenKeys,
  gradeAnswer,
  type IDueSkill,
  type IProgressSummary,
  listAnswerableBlocks,
  previousDayKey,
  type ProgressEvent,
  REVIEW_AFTER_DAYS,
  xpOf,
} from '@repo/shared/utils';
import { type AttemptAnswerDto, type AttemptBatchDto } from '@repo/shared/validations';
import { CollectionType } from '@repo/shared/enums';
import { Model, Types } from 'mongoose';
import { Attempt, AttemptDocument } from './attempt.schema';

/** How far back the summary reads, and how many answers at most. */
const SUMMARY_DAYS = 400;
const SUMMARY_MAX_ROWS = 10_000;
/**
 * One sitting with a question: within this long, only its first answer counts as a first try, so
 * replaying answers cannot farm XP or mastery, while practising it again tomorrow still counts.
 */
const SITTING_MS = 12 * 60 * 60 * 1000;
/** Retries that earn XP, per question per day: past this, more tries earn nothing. */
const MAX_RETRY_XP = 2;
/** Skills offered for review at once. */
const MAX_DUE_SKILLS = 5;

type ISummaryRow = Pick<
  Attempt,
  'course' | 'courseModule' | 'material' | 'blockId' | 'skill' | 'isCorrect' | 'hintUsed' | 'try'
> & {
  createdAt: Date;
};

/**
 * Skills whose last practice is older than their level allows (`REVIEW_AFTER_DAYS`), weakest and
 * longest-waiting first, each with the lesson it was last practised in. Rows come newest first.
 */
const dueSkillsOf = (rows: ISummaryRow[], now: string, timeZone: string): IDueSkill[] => {
  const bySkill = new Map<string, ISummaryRow[]>();
  rows
    .filter((row) => row.skill && row.try === 1)
    .forEach((row) => {
      const key = `${String(row.course)}:${row.skill}`;
      bySkill.set(key, [...(bySkill.get(key) ?? []), row]);
    });
  const rank = { new: 0, learning: 1, practised: 2, mastered: 3 };
  return [...bySkill.values()]
    .map((list) => {
      const last = list[0];
      return {
        ...computeMastery(last.skill, list),
        course: String(last.course),
        courseModule: String(last.courseModule),
        material: String(last.material),
        lastAt: last.createdAt.toISOString(),
      };
    })
    .filter(
      (skill) =>
        daysBetweenKeys(dayKeyIn(skill.lastAt, timeZone), dayKeyIn(now, timeZone)) >= REVIEW_AFTER_DAYS[skill.level],
    )
    .sort((a, b) => rank[a.level] - rank[b.level] || a.lastAt.localeCompare(b.lastAt))
    .slice(0, MAX_DUE_SKILLS);
};

/** The answer's shape narrowed to the union `gradeAnswer` takes, or null when it fits neither. */
const toAnswer = (answer: AttemptAnswerDto): AttemptAnswer | null => {
  if (answer.kind === 'check') return answer.option === undefined ? null : { kind: 'check', option: answer.option };
  const { values, response } = answer;
  if (values === undefined || response === undefined) return null;
  if (!Object.values(values).every((value) => typeof value === 'number')) return null;
  return { kind: 'problem', values, response };
};

@Injectable()
export class AttemptService {
  constructor(
    @InjectModel(Attempt.name) private attemptModel: Model<AttemptDocument>,
    private readonly courseService: CourseService,
  ) {}

  /**
   * Grades and stores a lesson's tries, once the course is shown to be open to the learner and to
   * hold the lesson. Each is graded here against the lesson as stored, never by
   * what the client says; a try at a block the lesson no longer has is dropped, since the learner
   * answered a question that has since changed. Idempotent on the client-minted `_id`.
   */
  async record(org: Types.ObjectId, userId: Types.ObjectId, payload: AttemptBatchDto): Promise<AttemptDto[]> {
    const lesson = await this.courseService.getCourseLesson(org, payload.course, payload.material);
    if (!lesson) throw new NotFoundException('Lesson not found in this course.');
    const { material } = lesson;
    const blocks = new Map(listAnswerableBlocks(material.content?.doc ?? null).map((block) => [block.id, block]));
    const answeredBefore = await this.countRecentAnswers(userId, payload);
    const answeredNow = new Map<string, number>();
    const rows = payload.attempts.flatMap((attempt) => {
      const block = blocks.get(attempt.blockId);
      const answer = toAnswer(attempt.answer);
      if (!block || !answer) return [];
      const isCorrect = gradeAnswer(block, answer);
      if (isCorrect === null) return [];
      // The try is never lower than the answers already given to this block in the sitting.
      const seen = (answeredBefore.get(block.id) ?? 0) + (answeredNow.get(block.id) ?? 0);
      answeredNow.set(block.id, (answeredNow.get(block.id) ?? 0) + 1);
      return [
        {
          _id: new Types.ObjectId(attempt._id),
          course: payload.course,
          courseModule: lesson.courseModule,
          material: payload.material,
          blockId: block.id,
          kind: block.kind,
          skill: block.skill,
          isCorrect,
          try: Math.max(attempt.try, seen + 1),
          hintUsed: attempt.hintUsed,
          timeMs: attempt.timeMs,
        },
      ];
    });
    if (!rows.length) throw new BadRequestException('None of these answers fit the lesson as it is now.');
    // Keyed on the learner too, so an `_id` that is someone else's row collides instead of reading it.
    await this.attemptModel.bulkWrite(
      rows.map(({ _id, ...fields }) => ({
        updateOne: {
          filter: { _id, createdBy: userId },
          update: { $setOnInsert: { ...fields, _deleted: false } },
          upsert: true,
        },
      })),
    );
    const saved = await this.attemptModel
      .find({ _id: { $in: rows.map((row) => row._id) }, createdBy: userId })
      .lean<AttemptDocument[]>();
    return saved.map((row) => this.toDto(row));
  }

  /** Answers already stored for each block of this batch's lesson in the sitting, this batch's own resent rows aside. */
  private async countRecentAnswers(userId: Types.ObjectId, payload: AttemptBatchDto): Promise<Map<string, number>> {
    const rows = await this.attemptModel
      .find({
        createdBy: userId,
        material: payload.material,
        blockId: { $in: [...new Set(payload.attempts.map((attempt) => attempt.blockId))] },
        createdAt: { $gte: new Date(Date.now() - SITTING_MS) },
        _id: { $nin: payload.attempts.map((attempt) => new Types.ObjectId(attempt._id)) },
        _deleted: { $ne: true },
      })
      .select('blockId')
      .lean<Pick<Attempt, 'blockId'>[]>();
    const counts = new Map<string, number>();
    rows.forEach((row) => counts.set(row.blockId, (counts.get(row.blockId) ?? 0) + 1));
    return counts;
  }

  /** The learner's own tries on one course, newest first. */
  async getByCourse(userId: Types.ObjectId, courseId: string): Promise<AttemptDto[]> {
    const rows = await this.attemptModel
      .find({ createdBy: userId, course: courseId, _deleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(2000)
      .lean<AttemptDocument[]>();
    return rows.map((row) => this.toDto(row));
  }

  /** Mastery of every skill the learner has tried on a course, from their first tries. */
  async getMastery(userId: Types.ObjectId, courseId: string): Promise<ISkillMastery[]> {
    const rows = await this.attemptModel
      .find({ createdBy: userId, course: courseId, try: 1, skill: { $ne: '' }, _deleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .select('skill isCorrect hintUsed')
      .limit(2000)
      .lean<Pick<Attempt, 'skill' | 'isCorrect' | 'hintUsed'>[]>();
    const bySkill = new Map<string, { isCorrect: boolean; hintUsed: boolean }[]>();
    rows.forEach((row) => bySkill.set(row.skill, [...(bySkill.get(row.skill) ?? []), row]));
    return [...bySkill.entries()].map(([skill, evidence]) => computeMastery(skill, evidence));
  }

  /**
   * The learner's day (LEARN_BY_DOING §8, BRILLIANT_COURSES phase F): XP today and in all, the streak
   * in their own timezone, the last seven days, and the skills due for review. Worked out from their
   * answers and completed lessons on every read; nothing of it is stored.
   */
  async getSummary(userId: Types.ObjectId, timeZone: string): Promise<IProgressSummary> {
    const since = new Date(Date.now() - SUMMARY_DAYS * 86_400_000);
    const retries = new Map<string, number>();
    const countRetry = (row: ISummaryRow, day: string) => {
      const key = `${String(row.material)}:${row.blockId}:${day}`;
      retries.set(key, (retries.get(key) ?? 0) + 1);
      return retries.get(key) ?? 0;
    };
    const [rows, completed] = await Promise.all([
      this.attemptModel
        .find({ createdBy: userId, createdAt: { $gte: since }, _deleted: { $ne: true } })
        .select('course courseModule material blockId skill isCorrect hintUsed try createdAt')
        .sort({ createdAt: -1 })
        .limit(SUMMARY_MAX_ROWS)
        .lean<ISummaryRow[]>(),
      this.courseService.getCompletedModules(userId),
    ]);
    const events: ProgressEvent[] = [
      ...rows.flatMap((row): ProgressEvent[] => {
        const at = row.createdAt.toISOString();
        // Retries past the cap still happened, but earn nothing: answering again cannot farm XP.
        if (row.try > 1 && countRetry(row, dayKeyIn(at, timeZone)) > MAX_RETRY_XP) return [];
        return [{ kind: 'answer', at, isCorrect: row.isCorrect, try: row.try }];
      }),
      // Lessons only, dated by their first completion: re-saving an old row must not move its XP.
      ...completed.flatMap((row): ProgressEvent[] =>
        row.isCompleted && row.collectionRef === CollectionType.MATERIAL && row.createdAt
          ? [{ kind: 'lesson', at: row.createdAt }]
          : [],
      ),
    ];
    const now = new Date().toISOString();
    const today = dayKeyIn(now, timeZone);
    const xpByDay = new Map<string, number>();
    events.forEach((event) => {
      const day = dayKeyIn(event.at, timeZone);
      xpByDay.set(day, (xpByDay.get(day) ?? 0) + xpOf(event));
    });
    const week: IProgressSummary['week'] = [];
    for (let day = today, count = 0; count < 7; day = previousDayKey(day), count += 1) {
      week.unshift({ day, xp: xpByDay.get(day) ?? 0 });
    }
    const todays = events.filter((event) => dayKeyIn(event.at, timeZone) === today);
    return {
      today,
      streak: currentStreakOf(new Set(xpByDay.keys()), today),
      xpToday: xpByDay.get(today) ?? 0,
      xpTotal: [...xpByDay.values()].reduce((sum, xp) => sum + xp, 0),
      lessonsToday: todays.filter((event) => event.kind === 'lesson').length,
      answersToday: todays.filter((event) => event.kind === 'answer').length,
      week,
      dueSkills: dueSkillsOf(rows, now, timeZone),
    };
  }

  private toDto(row: AttemptDocument): AttemptDto {
    return {
      ...getTransformedBaseFields(row),
      course: String(row.course),
      courseModule: String(row.courseModule),
      material: String(row.material),
      blockId: row.blockId,
      kind: row.kind,
      skill: row.skill,
      isCorrect: row.isCorrect,
      try: row.try,
      hintUsed: row.hintUsed,
      timeMs: row.timeMs,
    };
  }
}
