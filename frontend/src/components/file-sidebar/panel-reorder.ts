import type { RefObject } from 'react';
import type { SidebarPanelKey } from '@/atoms';

const DRAG_DISTANCE_THRESHOLD_PX = 6;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

function getPanelElement(
  container: HTMLElement | null,
  key: SidebarPanelKey
): HTMLElement | null {
  return (
    container?.querySelector<HTMLElement>(`[data-sidebar-panel="${key}"]`) ??
    null
  );
}

export function startSidebarPanelDrag({
  event,
  panelKey,
  containerRef,
  getVisibleOrder,
  onReorder,
  onReorderEnd,
  onDragStart,
}: {
  event: React.PointerEvent;
  panelKey: SidebarPanelKey;
  containerRef: RefObject<HTMLElement | null>;
  getVisibleOrder: () => SidebarPanelKey[];
  onReorder: (nextVisibleOrder: SidebarPanelKey[]) => void;
  onReorderEnd: () => void;
  onDragStart: () => void;
}) {
  const startY = event.clientY;
  let active = false;
  let dragAnchorY = startY;
  let currentTranslateY = 0;

  function applyTranslate(el: HTMLElement, deltaY: number) {
    currentTranslateY = deltaY;
    el.style.transform = `translate3d(0, ${deltaY}px, 0)`;
  }

  function handlePointerMove(moveEvent: PointerEvent) {
    const container = containerRef.current;
    const panelEl = getPanelElement(container, panelKey);
    if (!container || !panelEl) return;

    if (!active) {
      if (Math.abs(moveEvent.clientY - startY) < DRAG_DISTANCE_THRESHOLD_PX) {
        return;
      }
      active = true;
      dragAnchorY = moveEvent.clientY;
      onDragStart();
      panelEl.style.zIndex = '20';
      document.body.classList.add('bb-force-grabbing');
    }

    const deltaY = moveEvent.clientY - dragAnchorY;
    applyTranslate(panelEl, deltaY);

    const order = getVisibleOrder();
    const index = order.indexOf(panelKey);
    if (index === -1) return;

    const currentRect = panelEl.getBoundingClientRect();
    let swapIndex: number | null = null;

    if (index > 0) {
      const prevKey = order[index - 1];
      const prevEl = prevKey ? getPanelElement(container, prevKey) : null;
      if (prevEl) {
        const prevRect = prevEl.getBoundingClientRect();
        if (currentRect.top < prevRect.top + prevRect.height / 2) {
          swapIndex = index - 1;
        }
      }
    }

    if (swapIndex === null && index < order.length - 1) {
      const nextKey = order[index + 1];
      const nextEl = nextKey ? getPanelElement(container, nextKey) : null;
      if (nextEl) {
        const nextRect = nextEl.getBoundingClientRect();
        if (currentRect.bottom > nextRect.top + nextRect.height / 2) {
          swapIndex = index + 1;
        }
      }
    }

    if (swapIndex === null) return;

    const nextOrder = [...order];
    const currentItem = nextOrder[index];
    const targetItem = nextOrder[swapIndex];
    if (currentItem === undefined || targetItem === undefined) return;
    nextOrder[index] = targetItem;
    nextOrder[swapIndex] = currentItem;

    // Snapshot natural positions before React commits the swapped DOM order.
    const oldDraggedNaturalTop = currentRect.top - currentTranslateY;
    const oldTops = new Map<SidebarPanelKey, number>();
    for (const key of order) {
      if (key === panelKey) continue;
      const el = getPanelElement(container, key);
      if (el) oldTops.set(key, el.getBoundingClientRect().top);
    }

    onReorder(nextOrder);

    const pointerYAtSwap = moveEvent.clientY;
    requestAnimationFrame(() => {
      const updatedPanelEl = getPanelElement(containerRef.current, panelKey);
      if (updatedPanelEl && active) {
        const newNaturalTop =
          updatedPanelEl.getBoundingClientRect().top - currentTranslateY;
        dragAnchorY += newNaturalTop - oldDraggedNaturalTop;
        applyTranslate(updatedPanelEl, pointerYAtSwap - dragAnchorY);
      }

      if (prefersReducedMotion()) return;
      for (const [key, oldTop] of oldTops) {
        const sibling = getPanelElement(containerRef.current, key);
        if (!sibling || typeof sibling.animate !== 'function') continue;
        const delta = oldTop - sibling.getBoundingClientRect().top;
        if (Math.abs(delta) < 1) continue;
        sibling.animate(
          [
            { transform: `translate3d(0, ${delta}px, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 180, easing: 'cubic-bezier(0.215, 0.61, 0.355, 1)' }
        );
      }
    });
  }

  function cleanup() {
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerup', handlePointerEnd);
    window.removeEventListener('pointercancel', handlePointerEnd);
    document.body.classList.remove('bb-force-grabbing');
    const panelEl = getPanelElement(containerRef.current, panelKey);
    if (panelEl) {
      panelEl.style.transform = '';
      panelEl.style.zIndex = '';
    }
  }

  function handlePointerEnd() {
    const wasActive = active;
    active = false;
    cleanup();
    if (wasActive) {
      onReorderEnd();
    }
  }

  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', handlePointerEnd);
  window.addEventListener('pointercancel', handlePointerEnd);
}
