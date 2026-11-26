import {
  useProjectSettingsQuery,
  useUpdateProjectSettingsMutation,
} from '@hooks/project-settings';
import {
  getVisibleSidebarOrder,
  mergeSidebarOrder,
} from '@utils/sidebar-panels';

import {
  type MotionValue,
  Reorder,
  motion,
  useMotionTemplate,
  useMotionValue,
} from 'motion/react';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef, useState } from 'react';
import { getDefaultButtonVariants } from '@/animations';
import {
  DEFAULT_SIDEBAR_FLEX_WEIGHTS,
  fileSidebarOpenStateAtom,
  isFileMaximizedAtom,
  isFullscreenAtom,
  MIN_FLEX_WEIGHT,
  type SidebarFlexWeights,
  type SidebarPanelKey,
} from '@/atoms';
import { SIDEBAR_PANEL_KEYS } from '@utils/sidebar-panels';
import { MotionIconButton } from '@components/buttons/index';
import { BottomItems } from './bottom-items';
import { MyFilesAccordion } from './my-files-accordion/index';
import { MyTagsAccordion } from './my-tags-accordion/index';
import { PinnedAccordion } from './pinned-accordion';
import { RecentAccordion } from './recent-accordion';
import { Spacer } from './spacer';
import { SidebarPanelLayoutContext } from './sidebar-accordion-panel';
import { CircleArrowLeft } from '@/icons/circle-arrow-left';
import { CircleArrowRight } from '@/icons/circle-arrow-right';
import { MySavedSearchesAccordion } from './my-saved-searches-accordion/index';
import { Tooltip } from '@components/tooltip/index';
import { cn } from '@utils/string-formatting';
import { useCurrentWindowWailsEvent } from '@hooks/events';
import { isRecord, readStoredJson } from '@utils/validation';
import { SIDEBAR_FILES_OPEN } from '@bindings/util/event-names';

const SIDEBAR_ACCORDIONS = {
  files: MyFilesAccordion,
  pinned: PinnedAccordion,
  recent: RecentAccordion,
  tags: MyTagsAccordion,
  savedSearches: MySavedSearchesAccordion,
};

export type FlexWeightMVs = Record<SidebarPanelKey, MotionValue<number>>;

function loadStoredWeights(): SidebarFlexWeights {
  try {
    const raw = localStorage.getItem('sidebarFlexWeights');
    if (!raw) return { ...DEFAULT_SIDEBAR_FLEX_WEIGHTS };
    const parsed = readStoredJson('sidebarFlexWeights');
    if (!isRecord(parsed)) return { ...DEFAULT_SIDEBAR_FLEX_WEIGHTS };
    const result = { ...DEFAULT_SIDEBAR_FLEX_WEIGHTS };
    for (const key of SIDEBAR_PANEL_KEYS) {
      const val = parsed[key];
      if (
        typeof val === 'number' &&
        Number.isFinite(val) &&
        val >= MIN_FLEX_WEIGHT
      ) {
        result[key] = val;
      }
    }
    return result;
  } catch {
    return { ...DEFAULT_SIDEBAR_FLEX_WEIGHTS };
  }
}

export function FileSidebar() {
  const { data: projectSettings, isSuccess: settingsLoaded } =
    useProjectSettingsQuery();
  const { sidebarWidth: savedSidebarWidth } = projectSettings.appearance;
  const width = useMotionValue(savedSidebarWidth);
  useEffect(() => {
    width.set(savedSidebarWidth);
  }, [width, savedSidebarWidth]);

  const isFullscreen = useAtomValue(isFullscreenAtom);
  const panelContainerRef = useRef<HTMLElement | null>(null);
  const scaledWidth = useMotionTemplate`calc(${width}px * var(--ui-scale))`;

  const openState = useAtomValue(fileSidebarOpenStateAtom);
  const setOpenState = useSetAtom(fileSidebarOpenStateAtom);
  const setIsFileMaximized = useSetAtom(isFileMaximizedAtom);
  const { mutate: updateSettings, isPending } =
    useUpdateProjectSettingsMutation();
  const isSaving = isPending || !settingsLoaded;
  const [draftOrder, setDraftOrder] = useState<SidebarPanelKey[] | null>(null);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const draftOrderRef = useRef<SidebarPanelKey[] | null>(null);
  const order = draftOrder ?? projectSettings.appearance.sidebarOrder;
  // Mount panels in their saved positions instead of animating from the default order.
  const visibleOrder = settingsLoaded
    ? getVisibleSidebarOrder(
        order,
        projectSettings.appearance.sidebarVisibility
      )
    : [];

  // Preview the move locally; the ref keeps the latest order available when dragging ends.
  function reorder(nextVisibleOrder: SidebarPanelKey[]) {
    const nextOrder = mergeSidebarOrder(order, nextVisibleOrder);
    draftOrderRef.current = nextOrder;
    setDraftOrder(nextOrder);
  }

  // Save once per completed move, then clear the preview to show confirmed settings.
  function finishDrag() {
    const sidebarOrder = draftOrderRef.current;
    if (!sidebarOrder || isSaving) return;
    updateSettings(
      {
        newProjectSettings: {
          ...projectSettings,
          appearance: { ...projectSettings.appearance, sidebarOrder },
        },
      },
      {
        onSettled: () => {
          draftOrderRef.current = null;
          setDraftOrder(null);
        },
      }
    );
  }

  // Keyboard moves swap visible neighbors and use the same save path as dragging.
  function movePanel(key: SidebarPanelKey, direction: number) {
    if (isSaving) return;
    const index = visibleOrder.indexOf(key);
    const target = index + direction;
    if (target < 0 || target >= visibleOrder.length) return;
    const next = [...visibleOrder];
    const current = next[index];
    const neighbor = next[target];
    if (current === undefined || neighbor === undefined) return;
    next[index] = neighbor;
    next[target] = current;
    reorder(next);
    finishDrag();
  }

  const storedWeightsRef = useRef<SidebarFlexWeights>(loadStoredWeights());
  const sw = storedWeightsRef.current;

  const flexWeightMVs: FlexWeightMVs = {
    files: useMotionValue(openState.files ? sw.files : 0),
    pinned: useMotionValue(openState.pinned ? sw.pinned : 0),
    recent: useMotionValue(openState.recent ? sw.recent : 0),
    tags: useMotionValue(openState.tags ? sw.tags : 0),
    savedSearches: useMotionValue(
      openState.savedSearches ? sw.savedSearches : 0
    ),
  };

  useCurrentWindowWailsEvent(SIDEBAR_FILES_OPEN, () => {
    setIsFileMaximized(false);
    setOpenState((prev) => ({ ...prev, files: true }));
  });

  return (
    <>
      <motion.aside
        aria-label="File navigation sidebar"
        style={{ width: scaledWidth }}
        className="text-md flex h-full flex-col shrink-0"
        data-testid="file-sidebar"
      >
        <header
          className={cn(
            'pr-2.5 flex gap-1 items-center justify-end w-full pl-[92px] h-(--app-header-height) shrink-0',
            isFullscreen && 'pl-[8px]'
          )}
        >
          <span className="flex items-center">
            <Tooltip content="Go back" shortcut="⌘[">
              <MotionIconButton
                {...getDefaultButtonVariants()}
                onPress={() => window.history.back()}
                data-testid="go-back-button"
                aria-label="Go back"
              >
                <CircleArrowLeft width="1.125rem" height="1.125rem" />
              </MotionIconButton>
            </Tooltip>
            <Tooltip content="Go forward" shortcut="⌘]">
              <MotionIconButton
                {...getDefaultButtonVariants()}
                onPress={() => window.history.forward()}
                data-testid="go-forward-button"
                aria-label="Go forward"
              >
                <CircleArrowRight width="1.125rem" height="1.125rem" />
              </MotionIconButton>
            </Tooltip>
          </span>
        </header>
        <Reorder.Group
          as="section"
          axis="y"
          values={visibleOrder}
          onReorder={reorder}
          ref={panelContainerRef}
          className="flex flex-1 flex-col min-h-0 pb-1"
        >
          <SidebarPanelLayoutContext
            value={{
              containerRef: panelContainerRef,
              flexWeightMVs,
              storedWeightsRef,
              reorderOptions: {
                visibleOrder,
                isSaving,
                layoutVersion,
                onPrepareReorder: () =>
                  setLayoutVersion((version) => version + 1),
                onReorderEnd: finishDrag,
                onMovePanel: movePanel,
              },
            }}
          >
            {visibleOrder.map((key) => {
              const Accordion = SIDEBAR_ACCORDIONS[key];
              return <Accordion key={key} />;
            })}
          </SidebarPanelLayoutContext>
        </Reorder.Group>
        <BottomItems />
      </motion.aside>
      <Spacer width={width} />
    </>
  );
}
