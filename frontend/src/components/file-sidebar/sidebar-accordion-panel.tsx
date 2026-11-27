import { AccordionButton } from '@components/accordion/accordion-button';
import { EyeSlash } from '@/icons/eye-slash';
import type { SidebarReorderOptions } from '@/types';
import { SIDEBAR_SECTION_OPTIONS } from '@utils/sidebar-panels';
import { useAtom, useSetAtom } from 'jotai';
import { useProjectSettings } from '@hooks/project-settings';
import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  createContext,
  use,
  useEffect,
  useId,
  useRef,
} from 'react';
import { getContextMenuAnchorPosition, isContextMenuKey } from '@utils/mouse';
import {
  animate,
  Reorder,
  useDragControls,
  useReducedMotion,
} from 'motion/react';
import { cn } from '@utils/string-formatting';
import { easingFunctions } from '@/animations';
import {
  contextMenuDataAtom,
  fileSidebarOpenStateAtom,
  instantOpenPanelAtom,
  type SidebarFlexWeights,
  type SidebarPanelKey,
} from '@/atoms';
import { PanelResizeHandle } from './panel-resize-handle';
import type { FlexWeightMVs } from './index';

type SidebarPanelLayout = {
  containerRef: RefObject<HTMLElement | null>;
  flexWeightMVs: FlexWeightMVs;
  storedWeightsRef: RefObject<SidebarFlexWeights>;
  reorderOptions: SidebarReorderOptions;
};

// Layout and reorder state shared by every panel, provided once by FileSidebar.
export const SidebarPanelLayoutContext =
  createContext<SidebarPanelLayout | null>(null);

export function SidebarAccordionPanel({
  panelKey,
  trigger,
  children,
}: {
  panelKey: SidebarPanelKey;
  trigger: Pick<ComponentProps<typeof AccordionButton>, 'icon' | 'title'> & {
    'data-testid'?: string;
  };
  children: ReactNode;
}) {
  const layout = use(SidebarPanelLayoutContext);
  if (!layout) {
    throw new Error('SidebarAccordionPanel must be inside FileSidebar');
  }

  const { containerRef, flexWeightMVs, storedWeightsRef, reorderOptions } =
    layout;
  const [openState, setOpenState] = useAtom(fileSidebarOpenStateAtom);
  const isOpen = openState[panelKey];
  const didDragRef = useRef(false);
  const dragControls = useDragControls();
  const reduceMotion = useReducedMotion();
  const flexGrowMV = flexWeightMVs[panelKey];
  const setContextMenuData = useSetAtom(contextMenuDataAtom);
  const { projectSettings, updateAppearance } = useProjectSettings();
  const visibilityKey = SIDEBAR_SECTION_OPTIONS.find(
    ({ value }) => value === panelKey
  )?.hideKey;
  const triggerId = useId();
  const panelId = useId();

  function openSectionContextMenu(x: number, y: number) {
    if (!visibilityKey) return;
    setContextMenuData({
      x,
      y,
      isShowing: true,
      targetId: null,
      selectionCount: 0,
      items: [
        {
          label: (
            <span className="flex items-center gap-1.5">
              <EyeSlash width="1rem" height="1rem" /> Hide
            </span>
          ),
          value: 'hide-section',
          textValue: 'Hide',
          onChange: () =>
            updateAppearance({
              sidebarVisibility: {
                ...projectSettings.appearance.sidebarVisibility,
                [visibilityKey]: true,
              },
            }),
        },
      ],
    });
  }

  const [instantOpenPanel, setInstantOpenPanel] = useAtom(instantOpenPanelAtom);

  useEffect(() => {
    const target = isOpen ? storedWeightsRef.current[panelKey] : 0;
    const isInstantOpen = isOpen && instantOpenPanel === panelKey;
    if (isInstantOpen) setInstantOpenPanel(null);
    if (reduceMotion || isInstantOpen) {
      flexGrowMV.jump(target);
      return;
    }
    animate(flexGrowMV, target, {
      ease: easingFunctions['ease-out-cubic'],
    });
  }, [
    isOpen,
    panelKey,
    flexGrowMV,
    storedWeightsRef,
    instantOpenPanel,
    setInstantOpenPanel,
    reduceMotion,
  ]);

  return (
    <Reorder.Item
      as="div"
      value={panelKey}
      // Flex redistributes height when sections hide; scaling would distort their contents.
      layout="position"
      dragListener={false}
      dragControls={dragControls}
      // Flex-weight animations change panel sizes outside React. Bump this before
      // dragging so reorder bounds reflect current heights, including closed panels.
      layoutDependency={reorderOptions.layoutVersion}
      onDragStart={() => {
        didDragRef.current = true;
      }}
      onDragEnd={reorderOptions.onReorderEnd}
      data-sidebar-panel={panelKey}
      className={cn(
        'relative flex flex-col min-w-0 overflow-hidden text-sm',
        isOpen ? 'min-h-0' : ''
      )}
      style={{
        flexGrow: flexGrowMV,
        flexShrink: isOpen ? 1 : 0,
        flexBasis: 'auto',
      }}
    >
      <PanelResizeHandle
        panelKey={panelKey}
        visibleOrder={reorderOptions.visibleOrder}
        containerRef={containerRef}
        flexWeightMVs={flexWeightMVs}
        storedWeightsRef={storedWeightsRef}
      />
      <div className="[&>button]:gap-1.5 [&>button]:px-2.5 [&>button]:py-0.75 [&>button]:text-sm [&>button]:leading-snug">
        <AccordionButton
          {...trigger}
          id={triggerId}
          {...(children ? { 'aria-controls': panelId } : {})}
          isOpen={isOpen}
          className="touch-none cursor-grab active:cursor-grabbing"
          onContextMenu={(event) => {
            if (!visibilityKey) return;
            event.preventDefault();
            event.stopPropagation();
            openSectionContextMenu(event.clientX, event.clientY);
          }}
          onPointerDown={(event) => {
            didDragRef.current = false;
            if (!reorderOptions.isSaving && event.button === 0) {
              // Flex-weight animations and resizing can leave cached reorder
              // bounds stale. Measure every panel before the pointer starts moving.
              reorderOptions.onPrepareReorder();
              // Allow small pointer movements during a click before starting a drag.
              dragControls.start(event, { distanceThreshold: 6 });
            }
          }}
          onPress={() => {
            // Releasing a drag must not also toggle the accordion.
            if (!didDragRef.current) {
              setOpenState((prev) => ({ [panelKey]: !prev[panelKey] }));
            }
          }}
          onKeyDown={(event) => {
            didDragRef.current = false;
            if (isContextMenuKey(event)) {
              if (!visibilityKey) return;
              event.preventDefault();
              event.stopPropagation();
              const pos = getContextMenuAnchorPosition(event);
              if (pos) openSectionContextMenu(pos.x, pos.y);
              return;
            }
            if (
              !event.altKey ||
              (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')
            )
              return;
            event.preventDefault();
            reorderOptions.onMovePanel(
              panelKey,
              event.key === 'ArrowUp' ? -1 : 1
            );
          }}
          aria-description="Drag to reorder, or press Alt and the up or down arrow key"
        />
      </div>
      {children && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={triggerId}
          inert={!isOpen}
          className="flex flex-1 basis-0 min-h-0 min-w-0 flex-col overflow-hidden text-sm"
        >
          {children}
        </div>
      )}
    </Reorder.Item>
  );
}
