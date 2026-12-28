import { Button } from '@repo/ui/app';
import { cn } from '@repo/ui/lib';
import { useCourse } from '@hooks/course.hook';
import { type ICourseModuleItem } from '@interfaces';
import { CaretDownIcon, CheckIcon, ClipboardTextIcon, StarIcon } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';

interface IProps {
  courseId: string;
  onSelectItem: (item: ICourseModuleItem) => void;
}

interface ILevel {
  key: number;
  title: string;
  items: ICourseModuleItem[];
}

/** Tiles wind left and right down a level, so the path reads as a path, not a list. */
const SHIFTS = ['translate-x-0', 'translate-x-12', 'translate-x-0', '-translate-x-12'];

type TileState = 'done' | 'next' | 'todo';

const TILE_CLASS: Record<TileState, string> = {
  done: 'bg-primary text-primary-foreground',
  next: 'border-4 border-primary bg-background text-primary ring-4 ring-primary/15',
  todo: 'bg-muted text-muted-foreground',
};

const itemName = (item: ICourseModuleItem) => item.material?.name ?? item.testPaper?.name ?? '';

/**
 * A course as a path of tiles, level by level (BRILLIANT_COURSES.md §5a). A level is the modules
 * sharing a `week`, named by their `subtitle`; a course without weeks is one level. The level
 * holding the next lesson is open and the next tile is ringed; finished and later levels fold
 * into a row each. Nothing is locked: any tile opens.
 */
export const LevelBoard = ({ courseId, onSelectItem }: IProps) => {
  const { getCourseModules, getCourseItems, isItemCompleted, getResumeItem, getItemId } = useCourse();
  const items = getCourseItems(courseId);
  // Compared by id: each lookup builds fresh item objects, so two copies of one item are never `===`.
  const resumeId = (() => {
    const resume = getResumeItem(courseId);
    return resume ? getItemId(resume) : '';
  })();

  const levels = useMemo(() => {
    const weekOf = new Map(getCourseModules(courseId).map((row) => [row._id, row]));
    const byWeek = new Map<number, ILevel>();
    items.forEach((item) => {
      const courseModule = weekOf.get(item.courseModuleId);
      const key = courseModule?.week ?? 1;
      const name = courseModule?.subtitle?.trim() ?? '';
      const title = !name || /^level\b/i.test(name) ? name || `Level ${key}` : `Level ${key} · ${name}`;
      const level = byWeek.get(key) ?? { key, title, items: [] };
      level.items.push(item);
      byWeek.set(key, level);
    });
    return [...byWeek.values()].sort((a, b) => a.key - b.key);
  }, [items, courseId]);

  const resumeLevel =
    levels.find((level) => level.items.some((item) => getItemId(item) === resumeId))?.key ?? levels[0]?.key;
  const [openLevels, setOpenLevels] = useState<number[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const isOpen = (key: number) => (openLevels.length ? openLevels.includes(key) : key === resumeLevel);

  const shownLevels = (): number[] => {
    if (openLevels.length) return openLevels;
    return resumeLevel === undefined ? [] : [resumeLevel];
  };

  const toggle = (key: number) => {
    const current = shownLevels();
    setOpenLevels(current.includes(key) ? current.filter((value) => value !== key) : [...current, key]);
  };

  if (!items.length) return null;

  const stateOf = (item: ICourseModuleItem): TileState => {
    if (isItemCompleted(item)) return 'done';
    return getItemId(item) === resumeId ? 'next' : 'todo';
  };

  return (
    <div className="flex flex-col gap-3">
      {levels.map((level) => {
        const done = level.items.filter(isItemCompleted).length;
        const isComplete = done === level.items.length;
        const open = isOpen(level.key);
        return (
          <section key={level.key} className="border border-border bg-background">
            <button
              type="button"
              onClick={() => toggle(level.key)}
              aria-expanded={open}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  isComplete ? 'bg-success/15 text-success' : 'bg-primary/10 text-primary',
                )}
              >
                {isComplete ? <StarIcon weight="fill" className="h-5 w-5" /> : level.key}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold text-foreground">{level.title}</span>
                <span className="text-xs text-muted-foreground">
                  {done} of {level.items.length} done
                </span>
              </span>
              <CaretDownIcon
                weight="bold"
                className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
              />
            </button>
            {open ? (
              <ol className="flex flex-col items-center gap-4 border-t border-border px-4 py-6">
                {level.items.map((item, index) => {
                  const state = stateOf(item);
                  const id = getItemId(item);
                  const isSelected = selectedId === id;
                  let action = 'Start';
                  if (state === 'done') action = 'Review';
                  else if (state === 'next') action = 'Continue';
                  return (
                    <li key={id} className="flex w-full flex-col items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedId(isSelected ? '' : id)}
                        aria-expanded={isSelected}
                        aria-label={`${itemName(item)}: ${state === 'done' ? 'done' : 'not done yet'}`}
                        className={cn(
                          'flex flex-col items-center gap-1.5 transition-transform focus-visible:outline-none',
                          SHIFTS[index % SHIFTS.length],
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-16 w-16 items-center justify-center rounded-full text-lg font-bold transition-colors',
                            TILE_CLASS[state],
                            isSelected && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
                          )}
                        >
                          {state === 'done' ? <CheckIcon weight="bold" className="h-7 w-7" /> : null}
                          {state !== 'done' && item.testPaper ? (
                            <ClipboardTextIcon weight="bold" className="h-7 w-7" />
                          ) : null}
                          {state !== 'done' && !item.testPaper ? index + 1 : null}
                        </span>
                        <span
                          className={cn(
                            'max-w-[10rem] text-center text-xs font-semibold',
                            state === 'todo' ? 'text-muted-foreground' : 'text-foreground',
                          )}
                        >
                          {itemName(item)}
                        </span>
                      </button>
                      {isSelected ? (
                        <div className="flex w-full max-w-sm flex-col gap-3 border border-border bg-card p-4 shadow-sm animate-in fade-in slide-in-from-top-1 duration-150 motion-reduce:animate-none">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-semibold text-foreground">{itemName(item)}</span>
                            <span className="text-xs text-muted-foreground">
                              {item.testPaper ? 'Quiz' : 'Lesson'}
                              {item.material?.durationMins ? ` · ${item.material.durationMins} min` : ''}
                            </span>
                          </div>
                          <Button isFull className="h-10" onClick={() => onSelectItem(item)}>
                            {action}
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            ) : null}
          </section>
        );
      })}
    </div>
  );
};
