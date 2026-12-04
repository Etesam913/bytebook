import {
  useProjectSettingsQuery,
  useUpdateProjectSettingsMutation,
} from '@hooks/project-settings';
import {
  getVisibleSidebarOrder,
  mergeSidebarOrder,
  SIDEBAR_SECTION_OPTIONS,
} from '@utils/sidebar-panels';
import { useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'react';
import { getDefaultButtonVariants } from '@/animations';
import {
  DEFAULT_SIDEBAR_FLEX_WEIGHTS,
  fileSidebarOpenStateAtom,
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
import { isRecord, readStoredJson } from '@utils/validation';
import { type ScalarValue, useScalarValue } from '@utils/scalar-value';
import { startSidebarPanelDrag } from './panel-reorder';
import { useSidebarWidth } from './hooks/use-sidebar-width';

const SIDEBAR_ACCORDIONS = {
  files: MyFilesAccordion,
  pinned: PinnedAccordion,
  recent: RecentAccordion,
  tags: MyTagsAccordion,
  savedSearches: MySavedSearchesAccordion,
};

export type FlexWeightMVs = Record<SidebarPanelKey, ScalarValue>;

function loadStoredWeights(): SidebarFlexWeights {
  const result = { ...DEFAULT_SIDEBAR_FLEX_WEIGHTS };
  const parsed = readStoredJson('sidebarFlexWeights');
  if (!isRecord(parsed)) return result;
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
}

export function FileSidebar() {
  const { data: projectSettings, isSuccess: settingsLoaded } =
    useProjectSettingsQuery();
  const { sidebarWidth: savedSidebarWidth } = projectSettings.appearance;
  const { width, asideRef } = useSidebarWidth(savedSidebarWidth);

  const isFullscreen = useAtomValue(isFullscreenAtom);
  const panelContainerRef = useRef<HTMLDivElement | null>(null);

  const openState = useAtomValue(fileSidebarOpenStateAtom);
  const { mutate: updateSettings, isPending } =
    useUpdateProjectSettingsMutation();
  const isSaving = isPending || !settingsLoaded;
  const [draftOrder, setDraftOrder] = useState<SidebarPanelKey[] | null>(null);
  const [reorderAnnouncement, setReorderAnnouncement] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const draftOrderRef = useRef<SidebarPanelKey[] | null>(null);
  const order = draftOrder ?? projectSettings.appearance.sidebarOrder;
  // Mount panels in their saved positions instead of animating from the default order.
  const visibleOrder = settingsLoaded
    ? getVisibleSidebarOrder(
        order,
        projectSettings.appearance.sidebarVisibility
      )
    : [];
  const visibleOrderRef = useRef(visibleOrder);
  useEffect(() => {
    visibleOrderRef.current = visibleOrder;
  }, [visibleOrder]);

  // Preview the move locally; the ref keeps the latest order available when dragging ends.
  function reorder(nextVisibleOrder: SidebarPanelKey[]) {
    const baseOrder = draftOrderRef.current ?? order;
    const nextOrder = mergeSidebarOrder(baseOrder, nextVisibleOrder);
    draftOrderRef.current = nextOrder;
    visibleOrderRef.current = nextVisibleOrder;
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
    const label =
      SIDEBAR_SECTION_OPTIONS.find((option) => option.value === key)?.label ??
      'Files';
    setReorderAnnouncement((prev) => ({
      id: (prev?.id ?? 0) + 1,
      message: `Moved ${label} to position ${target + 1} of ${visibleOrder.length}`,
    }));
  }

  const [initialWeights] = useState<SidebarFlexWeights>(loadStoredWeights);
  const storedWeightsRef = useRef<SidebarFlexWeights>(initialWeights);

  const flexWeightMVs: FlexWeightMVs = {
    files: useScalarValue(openState.files ? initialWeights.files : 0),
    pinned: useScalarValue(openState.pinned ? initialWeights.pinned : 0),
    recent: useScalarValue(openState.recent ? initialWeights.recent : 0),
    tags: useScalarValue(openState.tags ? initialWeights.tags : 0),
    savedSearches: useScalarValue(
      openState.savedSearches ? initialWeights.savedSearches : 0
    ),
  };

  return (
    <>
      <aside
        ref={asideRef}
        aria-label="File navigation sidebar"
        style={{ width: `calc(${savedSidebarWidth}px * var(--ui-scale))` }}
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
        <div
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
                onStartDrag: ({ event, panelKey, onDragStart }) => {
                  startSidebarPanelDrag({
                    event,
                    panelKey,
                    containerRef: panelContainerRef,
                    getVisibleOrder: () => visibleOrderRef.current,
                    onReorder: reorder,
                    onReorderEnd: finishDrag,
                    onDragStart,
                  });
                },
                onMovePanel: movePanel,
              },
            }}
          >
            {visibleOrder.map((key) => {
              const Accordion = SIDEBAR_ACCORDIONS[key];
              return <Accordion key={key} />;
            })}
          </SidebarPanelLayoutContext>
        </div>
        <BottomItems />
        <span role="status" aria-live="polite" className="sr-only">
          {reorderAnnouncement && (
            <span key={reorderAnnouncement.id}>
              {reorderAnnouncement.message}
            </span>
          )}
        </span>
      </aside>
      <Spacer width={width} />
    </>
  );
}
