import { useAtomValue } from 'jotai/react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { contextMenuDataAtom } from '@/atoms';

const ContextMenuPopover = lazy(() =>
  import('./context-menu-popover').then((module) => ({
    default: module.ContextMenuPopover,
  }))
);

export function ContextMenu() {
  const isShowing = useAtomValue(contextMenuDataAtom).isShowing;
  const [hasOpened, setHasOpened] = useState(false);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const wasShowingRef = useRef(false);

  if (isShowing && !hasOpened) {
    setHasOpened(true);
  }

  // The Popover is anchored to a hidden synthetic <span> rather than the real
  // trigger, so React Aria cannot restore focus automatically when it closes.
  // Track the active element on open and return focus to it on dismiss.
  useEffect(() => {
    if (isShowing && !wasShowingRef.current) {
      previouslyFocusedRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    } else if (!isShowing && wasShowingRef.current) {
      const target = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      if (target?.isConnected) {
        // Restore focus only if closing the menu didn't already move focus elsewhere.
        requestAnimationFrame(() => {
          if (
            target.isConnected &&
            (document.activeElement === document.body ||
              document.activeElement === null)
          ) {
            target.focus();
          }
        });
      }
    }

    wasShowingRef.current = isShowing;
  }, [isShowing]);

  if (!isShowing && !hasOpened) return null;

  return (
    <Suspense fallback={null}>
      <ContextMenuPopover />
    </Suspense>
  );
}
