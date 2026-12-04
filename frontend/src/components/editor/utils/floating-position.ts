export type FloatingPlacement = 'top' | 'bottom' | 'left';

export type VirtualAnchor = {
  getBoundingClientRect: () =>
    | DOMRect
    | {
        top: number;
        left: number;
        right: number;
        bottom: number;
        width: number;
        height: number;
      };
};

export function computeFloatingCoords({
  referenceRect,
  floatingWidth,
  floatingHeight,
  bounds,
  placement,
  offsetPx,
  flip,
  shiftPadding,
}: {
  referenceRect: {
    top: number;
    left: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
  };
  floatingWidth: number;
  floatingHeight: number;
  bounds: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  };
  placement: FloatingPlacement;
  offsetPx: number;
  flip: boolean;
  shiftPadding: number;
}): { x: number; y: number } {
  let effectivePlacement = placement;

  if (flip && (placement === 'top' || placement === 'bottom')) {
    const topY = referenceRect.top - floatingHeight - offsetPx;
    const bottomY = referenceRect.bottom + offsetPx;
    if (
      placement === 'top' &&
      topY < bounds.top + shiftPadding &&
      bottomY + floatingHeight <= bounds.bottom - shiftPadding
    ) {
      effectivePlacement = 'bottom';
    } else if (
      placement === 'bottom' &&
      bottomY + floatingHeight > bounds.bottom - shiftPadding &&
      topY >= bounds.top + shiftPadding
    ) {
      effectivePlacement = 'top';
    }
  }

  let x = 0;
  let y = 0;

  if (effectivePlacement === 'top') {
    x = referenceRect.left + referenceRect.width / 2 - floatingWidth / 2;
    y = referenceRect.top - floatingHeight - offsetPx;
  } else if (effectivePlacement === 'bottom') {
    x = referenceRect.left + referenceRect.width / 2 - floatingWidth / 2;
    y = referenceRect.bottom + offsetPx;
  } else {
    x = referenceRect.left - floatingWidth - offsetPx;
    y = referenceRect.top + referenceRect.height / 2 - floatingHeight / 2;
  }

  // Clamp along the cross-axis to keep the floating element inside clipping bounds.
  if (effectivePlacement === 'top' || effectivePlacement === 'bottom') {
    const minX = bounds.left + shiftPadding;
    const maxX = Math.max(minX, bounds.right - floatingWidth - shiftPadding);
    x = Math.min(Math.max(x, minX), maxX);
  } else {
    const minY = bounds.top + shiftPadding;
    const maxY = Math.max(minY, bounds.bottom - floatingHeight - shiftPadding);
    y = Math.min(Math.max(y, minY), maxY);
  }

  return { x: Math.round(x), y: Math.round(y) };
}

export function getClippingBounds(
  element: HTMLElement,
  strategy: 'absolute' | 'fixed'
) {
  let left = 0;
  let top = 0;
  let right = window.innerWidth;
  let bottom = window.innerHeight;

  if (strategy === 'fixed') {
    return { left, top, right, bottom };
  }

  let parent = element.parentElement;
  while (parent && parent !== document.body) {
    const style = getComputedStyle(parent);
    if (
      /(auto|scroll|hidden|clip)/.test(
        style.overflow + style.overflowX + style.overflowY
      )
    ) {
      const rect = parent.getBoundingClientRect();
      left = Math.max(left, rect.left);
      top = Math.max(top, rect.top);
      right = Math.min(right, rect.right);
      bottom = Math.min(bottom, rect.bottom);
    }
    parent = parent.parentElement;
  }

  return { left, top, right, bottom };
}
