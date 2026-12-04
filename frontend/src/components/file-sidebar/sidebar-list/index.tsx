import { lazy, Suspense, type ReactNode, useRef } from 'react';
import { ArrowRotateAnticlockwise } from '@/icons/arrow-rotate-anticlockwise';
import { Loader } from '@/icons/loader';
import { ErrorText } from '@components/error-text';
import { useAutoScrollDuringDrag } from '@hooks/draggable';
import type { VirtualSidebarListProps } from './virtual-sidebar-list';

const VirtualSidebarList = lazy(() =>
  import('./virtual-sidebar-list').then((module) => ({
    default: module.VirtualSidebarList,
  }))
) as typeof import('./virtual-sidebar-list').VirtualSidebarList;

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
      <div
        role="status"
        aria-label="Loading…"
        className="motion-safe:animate-[bb-fade-in_200ms_ease-out_350ms_both]"
      >
        <Loader width="1.25rem" height="1.25rem" className="mx-auto my-3" />
      </div>
    );
  }
  if (!data || data.length === 0) return <div>{emptyElement}</div>;

  return (
    <div className="flex flex-1 flex-col min-h-0 overflow-hidden scrollbar-none">
      <Suspense fallback={null}>
        <VirtualSidebarList
          {...props}
          data={data}
          scrollContainerRef={scrollContainerRef}
        />
      </Suspense>
    </div>
  );
}
