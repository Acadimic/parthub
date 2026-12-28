import { ExpandAllButton } from '@repo/ui/app';
import { Accordion, Tabs } from '@repo/ui/core';
import { useExpandedIds } from '@repo/ui/hooks';
import { cn } from '@repo/ui/lib';
import {
  CONTENT_TYPE_ICONS,
  CONTENT_TYPE_TONES,
  ContentKinds,
  ContentTypeBadge,
  getMaterialKinds,
} from '@components/app/badges';
import { BlankState } from '@components/others';
import { CourseOutlineTab, ModuleContentType } from '@enums';
import { useCourse } from '@hooks/course.hook';
import { type ICourseModuleItem } from '@interfaces';
import {
  ChatCircleDotsIcon,
  ChatsCircleIcon,
  ClipboardTextIcon,
  ListBulletsIcon,
  LockSimpleIcon,
  VideoCameraIcon,
} from '@phosphor-icons/react';
import { CourseNotesRow } from '@modules/notes';
import { LivePulse, LiveClassesPanel, hasLiveSession } from '@modules/sessions';
import { type ITabItem } from '@repo/ui/core';
import {
  type ICourseModule,
  useCourseLookups,
  useMaterialLookups,
  useMeetLookups,
  useSelectorLookups,
  useSelectorStore,
  useTestPaperLookups,
} from '@stores';
import { getPlural } from '@utils/helpers';
import { useEffect, useRef } from 'react';
import { CourseDiscussion, CourseDoubts } from './course-discussion';

interface IProps {
  courseId: string;
  /** Wider spacing and module descriptions; the learning view keeps it dense and adds the tests tab. */
  isPreview: boolean;
  /** A priced course without a seat: rows show a lock instead of their kind, and do not open. */
  isLocked: boolean;
  onSelectItem: (item: ICourseModuleItem) => void;
}

interface IListProps extends IProps {
  courseModules: ICourseModule[];
}

interface IRowProps {
  item: ICourseModuleItem;
  isPreview: boolean;
  isLocked: boolean;
  onSelect: (item: ICourseModuleItem) => void;
  /** Named only in the flat tests list, where a row has no module panel above it to say where it is. */
  moduleName?: string;
}

/** The mark's fill: done is a quiet tinted tick, so a finished list does not shout; selected beats idle. */
const getMarkClass = (type: ModuleContentType, isCompleted: boolean, isSelected: boolean, isLocked: boolean) => {
  if (isCompleted) return 'bg-success/15 text-success';
  if (isLocked) return 'bg-muted text-muted-foreground';
  return isSelected ? CONTENT_TYPE_TONES[type].solid : CONTENT_TYPE_TONES[type].soft;
};

/** The nearest ancestor that scrolls vertically, which is the list's panel; `null` outside one. */
const getScroller = (element: HTMLElement): HTMLElement | null => {
  let node = element.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
    node = node.parentElement;
  }
  return null;
};

/**
 * Brings a row to the bottom edge of its panel only when it is not already fully visible, so a row
 * the learner just clicked stays under the pointer. The panel's sticky toolbar hides its top
 * strip, so a row behind it counts as out of view.
 */
const revealRow = (row: HTMLElement) => {
  const scroller = getScroller(row);
  if (!scroller) return;
  const rowRect = row.getBoundingClientRect();
  const panelRect = scroller.getBoundingClientRect();
  const stickyHeight = scroller.querySelector<HTMLElement>('.sticky')?.getBoundingClientRect().height ?? 0;
  const isInView = rowRect.top >= panelRect.top + stickyHeight && rowRect.bottom <= panelRect.bottom;
  if (!isInView) row.scrollIntoView({ block: 'end' });
};

const OutlineItem = ({ item, isPreview, isLocked, onSelect, moduleName }: IRowProps) => {
  const { getModuleContentType, isItemCompleted, isItemSelected } = useCourse();
  const type = getModuleContentType(item.material, item.testPaper);
  const isCompleted = isItemCompleted(item);
  // While the course notes fill the content area, they are the selection, not the lesson behind them.
  const isNotesOpen = useSelectorStore((state) => state.isCourseNotesOpen);
  const isSelected = !isPreview && !isNotesOpen && isItemSelected(item);
  const details = item.material ?? item.testPaper;
  const kinds = item.material ? getMaterialKinds(item.material) : [];
  const RowIcon = isLocked ? LockSimpleIcon : CONTENT_TYPE_ICONS[isCompleted ? ModuleContentType.COMPLETED : type];
  const rowRef = useRef<HTMLButtonElement>(null);

  // The selected row keeps itself in view: on arrival from the preview, and as the lesson pager
  // moves on. Its module panel opens over 250ms, so the row's final place is known only after that.
  useEffect(() => {
    if (!isSelected) return;
    const timer = window.setTimeout(() => rowRef.current && revealRow(rowRef.current), 300);
    return () => window.clearTimeout(timer);
  }, [isSelected]);

  return (
    <button
      ref={rowRef}
      type="button"
      aria-current={isSelected ? 'true' : undefined}
      aria-disabled={isLocked || undefined}
      onClick={() => !isLocked && onSelect(item)}
      className={cn(
        'flex w-full items-center gap-3 border-l-2 px-3 py-2.5 text-left transition-colors hover:bg-accent/60',
        isSelected ? 'border-primary bg-accent' : 'border-transparent',
      )}
    >
      {/* The slot matches the module number's width, and steps back over the row's 2px selection
          border, so the item marks centre under the number and on the module's rail. */}
      <span className="-ml-0.5 flex h-7 w-7 shrink-0 items-center justify-center">
        {/* An opaque backing under the tinted mark, so the module's rail stops at it rather than showing through. */}
        <span className="rounded-full bg-background">
          <span
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-full transition-colors',
              getMarkClass(type, isCompleted, isSelected, isLocked),
            )}
          >
            <RowIcon weight="bold" className="h-3.5 w-3.5" />
          </span>
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{details?.name}</span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xxs text-muted-foreground/70">
          {/* A lesson of several kinds shows an icon for each; one kind keeps its named label. */}
          {kinds.length > 1 ? <ContentKinds kinds={kinds} size="xs" /> : <ContentTypeBadge type={type} size="xs" />}
          <span aria-hidden className="h-[3px] w-[3px] shrink-0 rounded-full bg-muted-foreground/50" />
          <span className="shrink-0">{details?.durationMins ?? 0} min</span>
          {moduleName ? (
            <>
              <span aria-hidden className="h-[3px] w-[3px] shrink-0 rounded-full bg-muted-foreground/50" />
              <span className="truncate">{moduleName}</span>
            </>
          ) : null}
        </span>
      </span>
    </button>
  );
};

/** A module's mark is always solid, open or folded, so a module never reads as an item; the rail
    under an open one ties its items to it. A done module keeps its number and turns green, so the
    order still reads down the list. */
const getModuleMarkClass = (isDone: boolean) =>
  isDone ? 'bg-success-fill text-success-fill-foreground' : 'bg-primary-fill text-primary-fill-foreground';

/** One module's title, with its position and a caption: its subtitle in the preview, progress while learning. */
const ModuleTitle = ({
  courseModule,
  index,
  itemCount,
  completedCount,
  caption,
}: {
  courseModule: ICourseModule;
  index: number;
  itemCount: number;
  completedCount: number;
  caption: string;
}) => {
  const isDone = itemCount > 0 && completedCount === itemCount;
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold transition-colors',
          getModuleMarkClass(isDone),
        )}
      >
        {index + 1}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{courseModule.name}</span>
        <span className="block text-xxs font-normal text-muted-foreground/70">{caption}</span>
      </span>
    </span>
  );
};

/** The line above a list: what it holds, and any control over the whole of it. Sticks while learning. */
const ListToolbar = ({
  summary,
  isSticky,
  action,
}: {
  summary: string;
  isSticky: boolean;
  action?: React.ReactNode;
}) => (
  <div
    className={cn(
      'flex min-h-[2.5rem] items-center justify-between gap-3 border-b border-border py-2 pl-4 pr-2',
      isSticky && 'sticky top-0 z-10 bg-background',
    )}
  >
    <span className="min-w-0 truncate text-xs text-muted-foreground">{summary}</span>
    {action}
  </div>
);

/**
 * A rail through an open module's item marks ties them to it. It is centred on the module's number:
 * the header's 16px padding (`[&_button]:px-4` below) plus half the 28px mark, less half the line.
 */
const MODULE_RAIL_CLASS =
  'relative flex flex-col before:absolute before:inset-y-0 before:left-[29.5px] before:border-l before:border-border';

/** The syllabus: one folding panel per module, with its lessons and tests inside. */
const ModuleList = ({ courseId, courseModules, isPreview, isLocked, onSelectItem }: IListProps) => {
  const { isItemCompleted, selectItem, isCourseMenuOpen, handleCourseMenuClick } = useCourse();
  // On a phone the outline is a drawer; opening the notes closes it, as picking a lesson does.
  const onOpenNotes = () => isCourseMenuOpen && handleCourseMenuClick();
  const { getMaterialsByIds } = useMaterialLookups();
  const { getTestPapersByIds } = useTestPaperLookups();
  const { selectedCourseModuleId } = useSelectorLookups();
  // Ids rather than positions, so a panel stays open if the module list arrives or reorders later.
  const { isExpanded, isAllExpanded, expand, setExpandedIds, toggleAll } = useExpandedIds(
    courseModules.map((courseModule) => courseModule._id),
  );

  // Every module starts folded; while learning, the one holding the current lesson opens itself,
  // so moving to the next lesson across a module boundary keeps it in view.
  useEffect(() => {
    if (isPreview || !selectedCourseModuleId) return;
    expand(selectedCourseModuleId);
  }, [isPreview, selectedCourseModuleId, expand]);

  const getModuleItems = (courseModule: ICourseModule): ICourseModuleItem[] => [
    ...getMaterialsByIds(courseModule.materials ?? []).map((material) => ({
      courseId,
      courseModuleId: courseModule._id,
      material,
    })),
    ...getTestPapersByIds(courseModule.testPapers ?? []).map((testPaper) => ({
      courseId,
      courseModuleId: courseModule._id,
      testPaper,
    })),
  ];

  const openIndexes = courseModules.flatMap((courseModule, index) => (isExpanded(courseModule._id) ? [index] : []));

  // While learning, opening a module starts its first item, so it is one tap rather than two. It
  // calls `selectItem` rather than `onSelectItem`, which would close the phone's outline drawer.
  const onOpenIndexesChange = (indexes: number[]) => {
    setExpandedIds(indexes.map((index) => courseModules[index]._id));
    const opened = courseModules[indexes.find((index) => !openIndexes.includes(index)) ?? -1];
    if (isPreview || !opened || opened._id === selectedCourseModuleId) return;
    const [firstItem] = getModuleItems(opened);
    if (firstItem) selectItem(firstItem);
  };
  const itemCount = courseModules.reduce(
    (count, courseModule) => count + (courseModule.materials?.length ?? 0) + (courseModule.testPapers?.length ?? 0),
    0,
  );

  return (
    <>
      <ListToolbar
        summary={`${courseModules.length} ${getPlural(courseModules.length, 'module')} · ${itemCount} ${getPlural(itemCount, 'item')}`}
        isSticky={!isPreview}
        action={
          <ExpandAllButton
            isAllExpanded={isAllExpanded}
            onClick={toggleAll}
            className="shrink-0 px-2.5 py-1 text-xs text-primary"
          />
        }
      />
      {/* The notes are the enrolled learner's; the preview page links to them instead. */}
      {isPreview ? null : <CourseNotesRow courseId={courseId} onOpen={onOpenNotes} />}
      <Accordion
        type="multiple"
        openIndexes={openIndexes}
        onOpenIndexesChange={onOpenIndexesChange}
        contentClassName="px-0 pb-0"
        className="[&>div:last-child]:border-b-0 [&_button]:px-4 [&_button]:py-3"
        items={courseModules.map((courseModule, index) => {
          const items = getModuleItems(courseModule);
          const completedCount = items.filter(isItemCompleted).length;
          const progress = items.length
            ? `${completedCount} of ${items.length} ${getPlural(items.length, 'item')} done`
            : 'No items yet';
          return {
            id: courseModule._id,
            title: (
              <ModuleTitle
                courseModule={courseModule}
                index={index}
                itemCount={items.length}
                completedCount={completedCount}
                caption={isPreview && courseModule.subtitle ? courseModule.subtitle : progress}
              />
            ),
            component: (
              <div>
                {isPreview && courseModule.description ? (
                  <p className="whitespace-pre-line px-4 pb-2 pt-1 text-sm text-muted-foreground">
                    {courseModule.description}
                  </p>
                ) : null}
                <div className={MODULE_RAIL_CLASS}>
                  {/* The divider sits on a wrapper, inset, so it neither recolours the selection bar nor spans the row. */}
                  {items.map((item) => (
                    <div
                      key={item.material?._id ?? item.testPaper?._id}
                      className="relative before:absolute before:inset-x-4 before:top-0 before:border-t before:border-dotted before:border-border"
                    >
                      <OutlineItem item={item} isPreview={isPreview} isLocked={isLocked} onSelect={onSelectItem} />
                    </div>
                  ))}
                </div>
              </div>
            ),
          };
        })}
      />
    </>
  );
};

/** Every test paper in the course in one flat list, for a learner who only wants to practise. */
const TestList = ({ courseId, courseModules, isPreview, isLocked, onSelectItem }: IListProps) => {
  const { getCourseItems, isItemCompleted, isCourseMenuOpen, handleCourseMenuClick } = useCourse();
  const onOpenNotes = () => isCourseMenuOpen && handleCourseMenuClick();
  const tests = getCourseItems(courseId).filter((item) => item.testPaper);
  const completedCount = tests.filter(isItemCompleted).length;
  const getModuleName = (courseModuleId: string) =>
    courseModules.find((courseModule) => courseModule._id === courseModuleId)?.name;

  if (!tests.length) {
    return (
      <BlankState
        label="No tests yet"
        description="Tests will appear here once your teacher adds them to the course."
      />
    );
  }

  return (
    <>
      <ListToolbar
        summary={`${tests.length} ${getPlural(tests.length, 'test')} · ${completedCount} done`}
        isSticky={!isPreview}
      />
      {/* The notes to revise from before a test, as in Contents. */}
      {isPreview ? null : <CourseNotesRow courseId={courseId} onOpen={onOpenNotes} />}
      <div className="flex flex-col">
        {tests.map((item) => (
          <div
            key={item.testPaper?._id}
            className="relative before:absolute before:inset-x-4 before:top-0 before:border-t before:border-dotted before:border-border first:before:border-0"
          >
            <OutlineItem
              item={item}
              isPreview={isPreview}
              isLocked={isLocked}
              onSelect={onSelectItem}
              moduleName={getModuleName(item.courseModuleId)}
            />
          </div>
        ))}
      </div>
    </>
  );
};

/** The tabs only the learning view has. */
const LEARNING_ONLY_TABS = [CourseOutlineTab.DOUBTS, CourseOutlineTab.DISCUSSION];

export const CourseOutline = (props: IProps) => {
  const { courseId, isPreview } = props;
  const { getCourseModules } = useCourse();
  const { isLoading, getCourseById } = useCourseLookups();
  const { getMeetsByIds } = useMeetLookups();
  const { selectedCourseOutlineTab, setSelectedCourseOutlineTab } = useSelectorLookups();
  const courseModules = getCourseModules(courseId);

  // The preview has no Doubts or Discussion tab. A choice made in the learning view is dropped here
  // rather than carried back in, so returning from the preview lands on Contents or Tests.
  const isStaleTab = isPreview && LEARNING_ONLY_TABS.includes(selectedCourseOutlineTab);
  useEffect(() => {
    if (isStaleTab) setSelectedCourseOutlineTab(CourseOutlineTab.CONTENTS);
  }, [isStaleTab]);

  if (!courseModules.length) {
    if (isLoading('courseModules')) return null;
    return (
      <BlankState label="No modules yet" description="Lessons and tests will appear here once they are published." />
    );
  }

  // While learning, the strip stays put and each panel scrolls under it, so the tabs are always
  // one tap away; the caller gives the outline a column to fill (see `CourseModules`). The
  // preview page scrolls as a whole, so there the panels simply flow. The tab lives in the store,
  // so a test picked from the preview's Tests tab opens the learning view on that tab.
  const tabs: (ITabItem & { key: CourseOutlineTab })[] = [
    {
      key: CourseOutlineTab.CONTENTS,
      label: 'Contents',
      icon: <ListBulletsIcon weight="bold" className="h-3.5 w-3.5" />,
      component: <ModuleList {...props} courseModules={courseModules} />,
    },
    {
      key: CourseOutlineTab.TESTS,
      label: 'Tests',
      icon: <ClipboardTextIcon weight="bold" className="h-3.5 w-3.5" />,
      component: <TestList {...props} courseModules={courseModules} />,
    },
  ];
  const meets = getMeetsByIds(getCourseById(courseId)?.meets ?? []);
  // Five tabs share the learning pane, so the label is the short one there.
  tabs.push({
    key: CourseOutlineTab.LIVE_CLASSES,
    label: isPreview ? 'Live classes' : 'Live',
    icon: hasLiveSession(meets) ? <LivePulse /> : <VideoCameraIcon weight="bold" className="h-3.5 w-3.5" />,
    component: <LiveClassesPanel meets={meets} isSticky={!isPreview} />,
  });
  // The discussion and the doubts belong to the learning view, where the learner is enrolled; the
  // preview page shows reviews in a section of its own.
  if (!isPreview) {
    tabs.push(
      {
        key: CourseOutlineTab.DOUBTS,
        label: 'Doubts',
        icon: <ChatCircleDotsIcon weight="bold" className="h-3.5 w-3.5" />,
        component: <CourseDoubts courseId={courseId} />,
      },
      {
        key: CourseOutlineTab.DISCUSSION,
        label: 'Discussion',
        icon: <ChatsCircleIcon weight="bold" className="h-3.5 w-3.5" />,
        component: <CourseDiscussion courseId={courseId} />,
      },
    );
  }
  const selectedIndex = tabs.findIndex((tab) => tab.key === selectedCourseOutlineTab);

  return (
    <Tabs
      value={Math.max(selectedIndex, 0)}
      onChange={(index) => setSelectedCourseOutlineTab(tabs[index]?.key ?? CourseOutlineTab.CONTENTS)}
      className={cn(!isPreview && 'flex min-h-0 flex-1 flex-col')}
      contentClassName={cn('mt-0', !isPreview && 'min-h-0 flex-1 overflow-y-auto')}
      // Five tabs share the learning pane: tighter, and with icons only where there is room for them —
      // the full-width drawer on a phone, where the five just fit at the narrower spacing, and the
      // inline pane once it is at its widest.
      triggerClassName={cn(
        'py-1.5 text-xs',
        isPreview
          ? 'px-3'
          : 'px-1.5 sm:px-2 [&>div]:gap-1 sm:[&>div]:gap-1.5 [&_svg]:block lg:[&_svg]:hidden xl:[&_svg]:block',
      )}
      tabs={tabs}
    />
  );
};
