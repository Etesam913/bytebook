import { useRef } from 'react';
import { useStore } from 'jotai';
import { isFileMaximizedAtom } from '@/atoms';
import { TOGGLE_SIDEBAR } from '@bindings/util/event-names';
import { useCurrentWindowWailsEvent } from '@hooks/events';
import { logger } from '@utils/logging';
import { createLeadingThrottle } from '@utils/timing';

const throttleSidebarToggle = createLeadingThrottle(250);

export type SlideAnimationControls = {
  slideX: (from: number) => void;
};

export function useSlideAnimationControls() {
  const ref = useRef<HTMLDivElement | null>(null);
  const controls: SlideAnimationControls = {
    slideX(from: number) {
      const element = ref.current;
      if (!element || typeof element.animate !== 'function') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      element.animate(
        [
          { transform: `translateX(${from}px)` },
          { transform: 'translateX(0)' },
        ],
        {
          duration: 300,
          easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
        }
      );
    },
  };
  return { ref, controls };
}

export function toggleFileMaximized(
  store: ReturnType<typeof useStore>,
  animationControls: SlideAnimationControls
) {
  const isMaximized = store.get(isFileMaximizedAtom);
  store.set(isFileMaximizedAtom, !isMaximized);
  animationControls.slideX(isMaximized ? -40 : 50);
}

export function useToggleSidebarEvent(
  animationControls: SlideAnimationControls
) {
  const store = useStore();

  useCurrentWindowWailsEvent(TOGGLE_SIDEBAR, () => {
    if (!throttleSidebarToggle()) return;
    logger.event(TOGGLE_SIDEBAR);
    toggleFileMaximized(store, animationControls);
  });
}
