import { useAtom, useAtomValue } from 'jotai/react';
import { useEffect, useRef } from 'react';
import type { Key } from 'react-aria-components';
import { Popover } from 'react-aria-components/Popover';
import { contextMenuDataAtom, sidebarSelectionAtom } from '@/atoms';
import { AppMenu, AppMenuItem } from '@components/menu';
import { createSelectionKey, FILE_SELECTION_PREFIX } from '@utils/selection';

export function ContextMenu() {
  const [
    { isShowing, items, x, y, targetId, selectionCount },
    setContextMenuData,
  ] = useAtom(contextMenuDataAtom);

  const { selections } = useAtomValue(sidebarSelectionAtom);
  const isTargetInSelection =
    targetId != null &&
    selections.has(createSelectionKey(FILE_SELECTION_PREFIX, targetId));

  let effectiveCount = selections.size;
  if (selectionCount !== undefined) {
    effectiveCount = selectionCount;
  } else if (!isTargetInSelection && targetId !== null) {
    effectiveCount = 1;
  }

  const selectionCountLabel =
    effectiveCount > 99 ? '99+' : effectiveCount.toString();

  const triggerRef = useRef<HTMLSpanElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const wasShowingRef = useRef(false);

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

  function handleAction(key: Key) {
    const item = items.find((i) => i.value === String(key));
    if (item?.onChange) {
      item.onChange();
    }
    setContextMenuData((prev) => ({ ...prev, isShowing: false }));
  }

  function handleOpenChange(open: boolean) {
    if (!open) {
      setContextMenuData((prev) =>
        prev.isShowing ? { ...prev, isShowing: false } : prev
      );
    }
  }

  return (
    <>
      <div
        style={{
          position: 'fixed',
          left: x,
          top: y,
          width: 0,
          height: 0,
          pointerEvents: 'none',
        }}
      >
        <span ref={triggerRef} />
      </div>
      <Popover
        triggerRef={triggerRef}
        isOpen={isShowing}
        onOpenChange={handleOpenChange}
        placement="bottom start"
        shouldFlip
        className="rounded-xl border-[0.078125rem] border-zinc-300 bg-zinc-50/92.5 shadow-xl dark:border-zinc-600 dark:bg-zinc-700/92.5 outline-hidden"
      >
        {effectiveCount > 0 && (
          <div className="absolute rounded-full font-bold min-w-6 h-6 px-1 text-xs leading-none pointer-events-none text-white flex justify-center items-center -left-2 -top-2 bg-(--accent-color) z-60">
            <span aria-hidden="true">{selectionCountLabel}</span>
            <span className="sr-only">
              {effectiveCount} {effectiveCount === 1 ? 'item' : 'items'}{' '}
              selected
            </span>
          </div>
        )}
        <AppMenu
          onAction={handleAction}
          aria-label="Context menu"
          className="w-fit text-sm overflow-hidden"
          autoFocus="first"
        >
          {items.map((item) => (
            <AppMenuItem
              key={item.value}
              id={item.value}
              textValue={item.textValue}
            >
              {item.label}
            </AppMenuItem>
          ))}
        </AppMenu>
      </Popover>
    </>
  );
}
