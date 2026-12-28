import { type AttemptBatchDto, type AttemptDto, type AttemptItemDto } from '@repo/shared/contracts';
import { type ISkillMastery } from '@repo/shared/interfaces';
import { type IProgressSummary, type IRequestSlice, createRequestSlice } from '@repo/shared/utils';
import { type IAnswerEvent } from '@repo/ui/content';
import { create } from 'zustand';
import { AttemptService } from '../services';
import { getObjectId } from '../utils/helpers';

type AttemptFetch = 'attempts' | 'mastery' | 'summary';

/** Where a lesson sits, which every try on it is filed under. */
export interface ILessonPlace {
  course: string;
  courseModule: string;
  material: string;
}

/** A try as the reader knows it: graded on the device until the server's row replaces it. */
export type IAttemptRow = Pick<AttemptDto, '_id' | 'material' | 'blockId' | 'isCorrect' | 'try' | 'hintUsed'>;

interface IPending {
  place: ILessonPlace;
  item: AttemptItemDto;
  /** Sends that failed so far; a try is given up after `MAX_SENDS`. */
  sends: number;
}

/** Tries are sent a few seconds after the last one, so a burst of taps is one request. */
const FLUSH_DELAY_MS = 3000;
/** A failed send is tried again later; a try refused this often is one the server will never take. */
const MAX_SENDS = 3;
const RETRY_DELAY_MS = 15_000;
/** The server's own limits on a batch and on one try (`AttemptBatchDto`). */
const BATCH_SIZE = 100;
const MAX_TRY = 100;
const MAX_TIME_MS = 86_400_000;

export interface IAttemptState extends IRequestSlice<AttemptFetch> {
  /** The learner's tries by id, on the courses opened this session. */
  attemptMap: Record<string, IAttemptRow>;
  masteryByCourse: Record<string, ISkillMastery[]>;
  /** XP, streak and review for today; null until loaded. */
  summary: IProgressSummary | null;
  pending: IPending[];

  /** Records a try now, and queues it for the server. */
  addAnswer: (place: ILessonPlace, event: IAnswerEvent) => void;
  /** Sends what is queued; called on a timer and when the learner leaves the lesson. */
  flush: () => Promise<void>;
  /** Sends what is queued as the page is hidden or closed, in requests that outlive it. */
  flushOnLeave: () => void;
  loadCourseAttempts: (courseId: string) => Promise<void>;
  loadMastery: (courseId: string) => Promise<void>;
  loadSummary: () => Promise<void>;
  /** A lesson's tries, oldest first. */
  getLessonAttempts: (materialId: string) => IAttemptRow[];
}

const byId = (rows: IAttemptRow[]): Record<string, IAttemptRow> =>
  Object.fromEntries(rows.map((row) => [row._id, row]));

let flushTimer: ReturnType<typeof setTimeout> | null = null;

const scheduleFlush = (flush: () => Promise<void>, delay: number) => {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => void flush(), delay);
};

/** One request per lesson: a batch is filed under one course, module and lesson. */
const groupByLesson = (pending: IPending[]): IPending[][] => {
  const groups = new Map<string, IPending[]>();
  pending.forEach((entry) => groups.set(entry.place.material, [...(groups.get(entry.place.material) ?? []), entry]));
  return [...groups.values()];
};

const toBatch = (entries: IPending[]): AttemptBatchDto => ({
  ...entries[0].place,
  attempts: entries.map((entry) => entry.item),
});

const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_unused, index) =>
    items.slice(index * size, (index + 1) * size),
  );

export const useAttemptStore = create<IAttemptState>()((set, get) => ({
  attemptMap: {},
  masteryByCourse: {},
  summary: null,
  pending: [],
  ...createRequestSlice(['attempts', 'mastery', 'summary'], set, get),

  addAnswer: (place, event) => {
    const item: AttemptItemDto = {
      _id: getObjectId(),
      blockId: event.blockId,
      answer:
        event.answer.kind === 'check'
          ? { kind: 'check', option: event.answer.option }
          : { kind: 'problem', values: event.answer.values, response: event.answer.response },
      try: Math.min(event.try, MAX_TRY),
      hintUsed: event.hintUsed,
      timeMs: Math.min(event.timeMs, MAX_TIME_MS),
    };
    const row: IAttemptRow = {
      _id: item._id,
      material: place.material,
      blockId: event.blockId,
      isCorrect: event.isCorrect,
      try: event.try,
      hintUsed: event.hintUsed,
    };
    set((state) => ({
      attemptMap: { ...state.attemptMap, [row._id]: row },
      pending: [...state.pending, { place, item, sends: 0 }],
    }));
    scheduleFlush(get().flush, FLUSH_DELAY_MS);
  },

  flush: async () => {
    if (flushTimer) clearTimeout(flushTimer);
    flushTimer = null;
    const { pending } = get();
    if (!pending.length) return;
    set({ pending: [] });
    const batches = groupByLesson(pending);
    const failed: IPending[] = [];
    const sendBatch = async (entries: IPending[]) => {
      const { place } = entries[0];
      const result = await AttemptService.record(toBatch(entries)).catch(() => null);
      const saved = result?.data ?? [];
      if (!saved.length) {
        failed.push(...entries.map((entry) => ({ ...entry, sends: entry.sends + 1 })));
        return;
      }
      set((state) => ({ attemptMap: { ...state.attemptMap, ...byId(saved) } }));
      void get().loadMastery(place.course);
      void get().loadSummary();
    };
    await Promise.all(batches.flatMap((entries) => chunk(entries, BATCH_SIZE).map(sendBatch)));
    // A network error or a server fault is worth another go; a batch refused every time is dropped.
    const retry = failed.filter((entry) => entry.sends < MAX_SENDS);
    if (!retry.length) return;
    set((state) => ({ pending: [...retry, ...state.pending] }));
    scheduleFlush(get().flush, RETRY_DELAY_MS);
  },

  flushOnLeave: () => {
    if (flushTimer) clearTimeout(flushTimer);
    flushTimer = null;
    const { pending } = get();
    if (!pending.length) return;
    set({ pending: [] });
    // A send that fails puts its tries back, for the next flush if the page lives on (bfcache).
    const requeue = (batch: IPending[]) => set((state) => ({ pending: [...batch, ...state.pending] }));
    const sendOnLeave = async (batch: IPending[]) => {
      if (!(await AttemptService.recordOnLeave(toBatch(batch)))) requeue(batch);
    };
    groupByLesson(pending)
      .flatMap((entries) => chunk(entries, BATCH_SIZE))
      .forEach((batch) => void sendOnLeave(batch));
  },

  loadCourseAttempts: (courseId) =>
    get().run('attempts', async () => {
      const result = await AttemptService.getByCourse(courseId);
      const rows = result?.data ?? [];
      set((state) => ({
        attemptMap: { ...state.attemptMap, ...byId(rows) },
      }));
    }),

  loadMastery: (courseId) =>
    get().run('mastery', async () => {
      const result = await AttemptService.getMastery(courseId);
      if (result?.data) set((state) => ({ masteryByCourse: { ...state.masteryByCourse, [courseId]: result.data } }));
    }),

  loadSummary: () =>
    get().run('summary', async () => {
      const result = await AttemptService.getSummary();
      if (result?.data) set({ summary: result.data });
    }),

  getLessonAttempts: (materialId) => Object.values(get().attemptMap).filter((row) => row.material === materialId),
}));
