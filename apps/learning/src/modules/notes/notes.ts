import { type IRichText } from '@repo/shared/interfaces';
import { type ILessonNotes, richTextOfCards } from '@repo/shared/utils';
import { useSelectorStore } from '@stores';
import { useRouter } from 'next/router';

/** One level of a course's notes: its lessons with their cards, in course order. */
export interface INotesLevel {
  key: string;
  title: string;
  /** The title in two parts, for a printed header: "Level 02" over "HCF and LCM". */
  label: string;
  name: string;
  lessons: ILessonNotes[];
}

/** "Level 2 · HCF and LCM"; a course of days rather than levels groups by its modules. */
const levelOf = (lesson: ILessonNotes): Omit<INotesLevel, 'lessons'> => {
  if (lesson.week === null) {
    return { key: lesson.courseModule, title: lesson.moduleName, label: 'Module', name: lesson.moduleName };
  }
  const key = `level-${lesson.week}`;
  if (!lesson.theme) return { key, title: `Week ${lesson.week}`, label: 'Week', name: `Week ${lesson.week}` };
  const label = `Level ${String(lesson.week).padStart(2, '0')}`;
  return { key, title: `Level ${lesson.week} · ${lesson.theme}`, label, name: lesson.theme };
};

export const groupNotesByLevel = (notes: ILessonNotes[]): INotesLevel[] => {
  const levels = new Map<string, INotesLevel>();
  notes.forEach((lesson) => {
    const place = levelOf(lesson);
    const level = levels.get(place.key) ?? { ...place, lessons: [] };
    level.lessons.push(lesson);
    levels.set(place.key, level);
  });
  return [...levels.values()];
};

export const countCards = (lessons: ILessonNotes[]): number =>
  lessons.reduce((sum, lesson) => sum + lesson.cards.length, 0);

/** One card of the course's revision, with its place in the course and in its level. */
export interface IRevisionCard {
  key: string;
  content: IRichText;
  lesson: ILessonNotes;
  level: INotesLevel;
  /** The level's first card in the whole course's sequence, and how many cards the level has. */
  levelStart: number;
  levelSize: number;
}

/** Every card of the course in reading order, for the views that show one at a time. */
export const listRevisionCards = (levels: INotesLevel[]): IRevisionCard[] => {
  const cards: IRevisionCard[] = [];
  levels.forEach((level) => {
    const levelStart = cards.length;
    const levelSize = countCards(level.lessons);
    level.lessons.forEach((lesson) =>
      lesson.cards.forEach((card, index) =>
        cards.push({
          key: `${lesson.material}:${index}`,
          content: richTextOfCards([card]),
          lesson,
          level,
          levelStart,
          levelSize,
        }),
      ),
    );
  });
  return cards;
};

/** Opens a lesson from its notes, in the learning view. */
export const useOpenNotesLesson = (courseId: string) => {
  const { push } = useRouter();
  return (lesson: ILessonNotes) => {
    const selector = useSelectorStore.getState();
    selector.setSelectedCourseId(courseId);
    selector.setSelectedCourseModuleId(lesson.courseModule);
    selector.setSelectedMaterialId(lesson.material);
    selector.removeSelectedTestPaperId();
    selector.setSelectedLessonPageIndex(0);
    void push(`/courses/${courseId}/modules`);
  };
};
