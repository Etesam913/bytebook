import { useAtom } from 'jotai/react';
import {
  type HTMLAttributes,
  type Ref,
  type RefObject,
  type ReactNode,
  useRef,
} from 'react';
import { motion } from 'motion/react';
import { Components, Virtuoso } from 'react-virtuoso';
import { ArrowRotateAnticlockwise } from '@/icons/arrow-rotate-anticlockwise';
import { Loader } from '@/icons/loader';
import { ErrorText } from '@components/error-text';
import { sidebarSelectionAtom } from '@/atoms';
import { useInteractOutside } from 'react-aria/useInteractOutside';
import { cn } from '@utils/string-formatting';
import { SidebarListItem } from './sidebar-list-item';
import { SidebarContentType } from '@/types';
import { usePreventBoundaryOverscrollFlicker } from '@hooks/scroll';
import { useAutoScrollDuringDrag } from '@hooks/draggable';
import { isRegularMouseClick } from '@utils/mouse';

function ListComponent({
  className,
  ref,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> | undefined }) {
  return <div {...rest} ref={ref} className={cn('mt-[2px]', className)} />;
}

type VirtualSidebarListProps<T> = {
  data: T[];
  dataItemToKey: (item: T) => string;
  dataItemToSelectionRangeEntry: (item: T) => string;
  renderItem: (data: { dataItem: T; i: number }) => ReactNode;
  contentType: SidebarContentType;
};

function VirtualSidebarList<T>({
  data,
  dataItemToKey,
  dataItemToSelectionRangeEntry,
  renderItem,
  contentType,
  scrollContainerRef,
}: VirtualSidebarListProps<T> & {
  scrollContainerRef: RefObject<HTMLElement | null>;
}) {
  const internalListRef = useRef<HTMLElement | null>(null);
  const [sidebarSelection, setSidebarSelection] = useAtom(sidebarSelectionAtom);
  usePreventBoundaryOverscrollFlicker({ scrollElementRef: internalListRef });

  useInteractOutside({
    ref: internalListRef,
    onInteractOutside: (e) => {
      if (!isRegularMouseClick(e)) return;

      // Clicks on another sidebar item manage the selection themselves.
      const target = e.target;
      const clickedButton =
        target instanceof Element ? target.closest('button') : null;
      if (clickedButton?.classList.contains('list-sidebar-item')) return;

      // Only clear selections owned by this list, not ones from another sidebar section.
      const [firstSelection] = sidebarSelection.selections;
      if (firstSelection?.startsWith(contentType)) {
        setSidebarSelection((prev) => ({ ...prev, selections: new Set() }));
      }
    },
  });

  const components: Components<T, HTMLDivElement> = { List: ListComponent };

  return (
    <Virtuoso
      data={data}
      style={{ height: 0, flexGrow: 1 }}
      scrollerRef={(node) => {
        const element = node instanceof HTMLElement ? node : null;
        internalListRef.current = element;
        scrollContainerRef.current = element;
      }}
      components={components}
      totalCount={data.length}
      computeItemKey={(_, dataItem) => dataItemToKey(dataItem)}
      itemContent={(index, dataItem) => (
        <SidebarListItem
          key={dataItemToKey(dataItem)}
          dataItem={dataItem}
          allData={data}
          index={index}
          dataItemToSelectionRangeEntry={dataItemToSelectionRangeEntry}
          contentType={contentType}
        >
          {renderItem({ dataItem, i: index })}
        </SidebarListItem>
      )}
    />
  );
}

export function SidebarList<T>({
  isLoading,
  errorState,
  data,
  emptyElement,
  ...props
}: Omit<VirtualSidebarListProps<T>, 'data'> & {
  data: T[] | null;
  emptyElement?: ReactNode;
  isLoading?: boolean;
  errorState?: { isError: boolean; message: string; onRetry: () => void };
}) {
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  useAutoScrollDuringDrag(scrollContainerRef, { threshold: 60, speed: 20 });

  if (errorState?.isError) {
    return (
      <ErrorText
        message={errorState.message}
        onRetry={errorState.onRetry}
        icon={
          <ArrowRotateAnticlockwise
            className="will-change-transform"
            width="0.75rem"
            height="0.75rem"
          />
        }
      />
    );
  }
  if (isLoading) {
    return (
      <motion.div
        role="status"
        aria-label="Loading…"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.35 }}
      >
        <Loader width="1.25rem" height="1.25rem" className="mx-auto my-3" />
      </motion.div>
    );
  }
  if (!data || data.length === 0) return <div>{emptyElement}</div>;

  return (
    <div className="flex flex-1 flex-col min-h-0 overflow-hidden [scrollbar-width:none]">
      <VirtualSidebarList
        {...props}
        data={data}
        scrollContainerRef={scrollContainerRef}
      />
    </div>
  );
}
