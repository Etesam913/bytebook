type MouseLikeEvent = Pick<
  MouseEvent,
  'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'
>;

// Returns true if the event is a plain left-click with no modifier keys held.
export function isRegularMouseClick(event: MouseLikeEvent) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

// Returns true for the standard keyboard shortcuts that open a context menu.
export function isContextMenuKey(event: { key: string; shiftKey: boolean }) {
  return event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10');
}

// Returns anchor coordinates for a keyboard-triggered context menu, or null if unavailable.
export function getContextMenuAnchorPosition(event: {
  currentTarget: unknown;
}): { x: number; y: number } | null {
  if (!(event.currentTarget instanceof Element)) return null;
  const rect = event.currentTarget.getBoundingClientRect();
  return { x: rect.left, y: rect.bottom };
}
