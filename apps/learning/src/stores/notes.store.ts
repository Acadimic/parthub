import { type ILessonNotes, type IRequestSlice, createRequestSlice } from '@repo/shared/utils';
import { create } from 'zustand';
import { CourseService } from '../services';
import { onceInFlight } from '../utils/helpers';

type NotesFetch = 'notes';

export interface INotesState extends IRequestSlice<NotesFetch> {
  /** Each course's notes, lesson by lesson in course order, once loaded. */
  notesByCourse: Record<string, ILessonNotes[]>;
  /** The revision card each course was left on, so coming back from a lesson lands on it again. */
  cardIndexByCourse: Record<string, number>;
  setCardIndex: (courseId: string, index: number) => void;
  /** Loads a course's notes once; the panel, the page and the practice drawer all share them. */
  loadNotes: (courseId: string) => Promise<void>;
}

const fetchNotes = async (courseId: string): Promise<void> => {
  if (useNotesStore.getState().notesByCourse[courseId]) return;
  const result = await CourseService.getCourseNotes(courseId);
  if (!result?.data) throw new Error('The notes could not be loaded.');
  const notes = result.data;
  useNotesStore.setState((state) => ({ notesByCourse: { ...state.notesByCourse, [courseId]: notes } }));
};

export const useNotesStore = create<INotesState>()((set, get) => ({
  notesByCourse: {},
  cardIndexByCourse: {},
  ...createRequestSlice(['notes'], set, get),

  setCardIndex: (courseId, index) => {
    set((state) => ({ cardIndexByCourse: { ...state.cardIndexByCourse, [courseId]: index } }));
  },

  loadNotes: (courseId) => onceInFlight(`notes:${courseId}`, () => get().run('notes', () => fetchNotes(courseId))),
}));
