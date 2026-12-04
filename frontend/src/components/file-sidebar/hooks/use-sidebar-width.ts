import { useEffect, useRef } from 'react';
import { useScalarEffect, useScalarValue } from '@utils/scalar-value';

// Tracks sidebar width in a ScalarValue so dragging updates the DOM directly without React re-renders.
export function useSidebarWidth(savedSidebarWidth: number) {
  const width = useScalarValue(savedSidebarWidth);
  const asideRef = useRef<HTMLElement | null>(null);

  // Sync persisted width changes (e.g. settings loaded or updated in another window).
  useEffect(() => {
    width.set(savedSidebarWidth);
  }, [width, savedSidebarWidth]);

  useScalarEffect(width, (nextWidth) => {
    if (asideRef.current) {
      asideRef.current.style.width = `calc(${nextWidth}px * var(--ui-scale))`;
    }
  });

  return { width, asideRef };
}
