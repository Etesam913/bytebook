import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  computeFloatingCoords,
  getClippingBounds,
  type FloatingPlacement,
  type VirtualAnchor,
} from '../utils/floating-position';

export type { VirtualAnchor };

export function useFloatingPosition({
  isOpen,
  placement,
  offsetPx = 0,
  flip = false,
  shiftPadding = 8,
  strategy = 'absolute',
}: {
  isOpen: boolean;
  placement: FloatingPlacement;
  offsetPx?: number;
  flip?: boolean;
  shiftPadding?: number;
  strategy?: 'absolute' | 'fixed';
}) {
  const referenceRef = useRef<VirtualAnchor | null>(null);
  const floatingRef = useRef<HTMLElement | null>(null);
  const [coords, setCoords] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const optionsRef = useRef({
    placement,
    offsetPx,
    flip,
    shiftPadding,
    strategy,
  });
  // Keep options in a ref so ref callbacks always position with the latest config.
  useEffect(() => {
    optionsRef.current = { placement, offsetPx, flip, shiftPadding, strategy };
  }, [placement, offsetPx, flip, shiftPadding, strategy]);

  function update() {
    const reference = referenceRef.current;
    const floating = floatingRef.current;
    if (!reference || !floating) return;

    const opts = optionsRef.current;
    const referenceRect = reference.getBoundingClientRect();
    const floatingRect = floating.getBoundingClientRect();

    const viewportCoords = computeFloatingCoords({
      referenceRect,
      floatingWidth: floatingRect.width,
      floatingHeight: floatingRect.height,
      bounds: getClippingBounds(floating, opts.strategy),
      placement: opts.placement,
      offsetPx: opts.offsetPx,
      flip: opts.flip,
      shiftPadding: opts.shiftPadding,
    });

    let x = viewportCoords.x;
    let y = viewportCoords.y;

    if (opts.strategy === 'absolute') {
      const offsetParent = floating.offsetParent;
      if (offsetParent instanceof HTMLElement) {
        const parentRect = offsetParent.getBoundingClientRect();
        x -= parentRect.left;
        y -= parentRect.top;
      }
    }

    setCoords((prev) =>
      prev.x === Math.round(x) && prev.y === Math.round(y)
        ? prev
        : { x: Math.round(x), y: Math.round(y) }
    );
  }

  function setReference(anchor: VirtualAnchor | null) {
    referenceRef.current = anchor;
    if (anchor) update();
  }

  function setFloating(node: HTMLElement | null) {
    floatingRef.current = node;
    if (node && referenceRef.current) update();
  }

  // Reposition on open, scroll, resize, or floating element size changes.
  useLayoutEffect(() => {
    if (!isOpen) return;
    update();

    const handleUpdate = () => update();
    window.addEventListener('scroll', handleUpdate, true);
    window.addEventListener('resize', handleUpdate);

    const floating = floatingRef.current;
    let observer: ResizeObserver | null = null;
    if (floating && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(handleUpdate);
      observer.observe(floating);
    }

    return () => {
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('resize', handleUpdate);
      observer?.disconnect();
    };
  }, [isOpen, placement, offsetPx, flip, shiftPadding, strategy]);

  const floatingStyles: CSSProperties = {
    position: strategy,
    top: 0,
    left: 0,
    transform: `translate3d(${coords.x}px, ${coords.y}px, 0)`,
  };

  return {
    floatingStyles,
    floatingRef,
    setReference,
    setFloating,
    update,
  };
}
