import { Button, Modal } from '@repo/ui/app';
import { NotebookIcon } from '@phosphor-icons/react';
import { PositionType } from '@repo/shared/enums';
import { type ILessonNotes, listConceptCards } from '@repo/shared/utils';
import { useCourseStore, useMaterialStore } from '@stores';
import { useMemo, useState } from 'react';
import { countCards } from '../notes';
import { NoteLessons } from './NoteLessons';

/** A module's notes, read from its lessons already loaded: no request of their own. */
const useModuleNotes = (courseModuleId: string): ILessonNotes[] => {
  const courseModule = useCourseStore((state) => state.courseModuleMap[courseModuleId]);
  const materialMap = useMaterialStore((state) => state.materialMap);
  return useMemo(
    () =>
      (courseModule?.materials ?? []).flatMap((id) => {
        const material = materialMap[id];
        const cards = listConceptCards(material?.content?.doc ?? null);
        if (!material || !courseModule || !cards.length) return [];
        return [
          {
            courseModule: courseModule._id,
            moduleName: courseModule.name,
            week: courseModule.week ?? null,
            theme: courseModule.subtitle ?? '',
            material: material._id,
            name: material.name,
            cards,
          },
        ];
      }),
    [courseModule, materialMap],
  );
};

const cardsLabel = (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`;

/** The module's notes as a page of their own: every formula and key point of its lessons. */
export const ModuleNotesView = ({ courseModuleId }: { courseModuleId: string }) => {
  const lessons = useModuleNotes(courseModuleId);
  if (!lessons.length) return null;
  return (
    <section aria-label="Module notes" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <NotebookIcon weight="bold" className="h-6 w-6 text-primary" />
        <h2 className="text-2xl font-bold text-foreground">Module notes</h2>
        <span className="text-sm text-muted-foreground">· {cardsLabel(countCards(lessons))}</span>
      </div>
      <p className="text-sm text-muted-foreground">
        Every formula and key point of this module, to look over before you move on.
      </p>
      <NoteLessons lessons={lessons} onOpenLesson={null} />
    </section>
  );
};

/**
 * Where the whole lesson on one page ends: the notes stay out of the lesson and open on their own,
 * in a side panel, from one button under it.
 */
export const ModuleNotesButton = ({ courseModuleId }: { courseModuleId: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  const lessons = useModuleNotes(courseModuleId);
  if (!lessons.length) return null;
  return (
    <div className="mt-10 flex justify-center border-t border-border pt-6">
      <Button
        isSecondary
        className="h-11 px-5"
        onClick={() => setIsOpen(true)}
        leftsection={<NotebookIcon weight="bold" className="h-5 w-5 text-primary" />}
      >
        Module notes ({countCards(lessons)})
      </Button>
      <Modal
        title="Module notes"
        description={cardsLabel(countCards(lessons))}
        isOpen={isOpen}
        position={PositionType.RIGHT}
        onClose={() => setIsOpen(false)}
        component={
          <div className="py-2">
            <NoteLessons lessons={lessons} onOpenLesson={null} />
          </div>
        }
      />
    </div>
  );
};
