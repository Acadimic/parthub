import { Button } from '@repo/ui/app';
import { ArrowSquareOutIcon, PrinterIcon } from '@phosphor-icons/react';
import { useRouter } from 'next/router';
import { NotesLevels } from './NotesLevels';

/** The course's notes level by level, with ways to read them as a page or print them. */
export const CourseNotesPanel = ({ courseId }: { courseId: string }) => {
  const { push } = useRouter();
  return (
    <div className="flex flex-col gap-4 px-4 py-4 md:px-6">
      <div className="flex justify-end gap-2">
        <Button
          isSecondary
          className="h-8 px-3 text-xs"
          onClick={() => void push(`/courses/${courseId}/notes`)}
          leftsection={<ArrowSquareOutIcon weight="bold" className="h-4 w-4" />}
        >
          Open as page
        </Button>
        <Button
          isSecondary
          className="h-8 px-3 text-xs"
          onClick={() => window.open(`/courses/${courseId}/print?notes=1`, '_blank')}
          leftsection={<PrinterIcon weight="bold" className="h-4 w-4" />}
        >
          Print
        </Button>
      </div>
      <NotesLevels courseId={courseId} isCompact={false} anchorPrefix="panel-notes-" />
    </div>
  );
};
