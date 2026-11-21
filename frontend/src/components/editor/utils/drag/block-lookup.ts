import { calculateZoomLevel } from '@lexical/utils';
import { $getRoot, type LexicalEditor } from 'lexical';
import { Point, Rect } from './geometry';

/**
 * Returns the collapsed top and bottom margins for an element, accounting for
 * neighboring siblings so drop zones don't overlap margin gutters.
 */
function getCollapsedMargins(elem: HTMLElement): {
  marginTop: number;
  marginBottom: number;
} {
  const getMargin = (
    element: Element | null,
    margin: 'marginTop' | 'marginBottom'
  ): number =>
    element ? Number.parseFloat(window.getComputedStyle(element)[margin]) : 0;

  const { marginTop, marginBottom } = window.getComputedStyle(elem);

  const prevElemSiblingMarginBottom = getMargin(
    elem.previousElementSibling,
    'marginBottom'
  );

  const nextElemSiblingMarginTop = getMargin(
    elem.nextElementSibling,
    'marginTop'
  );

  const collapsedTopMargin = Math.max(
    Number.parseFloat(marginTop),
    prevElemSiblingMarginBottom
  );

  const collapsedBottomMargin = Math.max(
    Number.parseFloat(marginBottom),
    nextElemSiblingMarginTop
  );

  return { marginBottom: collapsedBottomMargin, marginTop: collapsedTopMargin };
}

export { getCollapsedMargins };

/**
 * Finds the root-level block DOM element closest to `event` coordinates.
 * When `useEdgeAsDefault` is set, pointers above/below the whole note snap to
 * the first/last block respectively.
 */
export function getBlockElement({
  event,
  editor,
  noteContainer,
  useEdgeAsDefault = false,
}: {
  event: MouseEvent;
  editor: LexicalEditor;
  noteContainer: HTMLElement;
  useEdgeAsDefault?: boolean;
}): HTMLElement | null {
  // Most mouse moves already hit a descendant of the block, including nested lists and tables.
  const root = editor.getRootElement();
  let target = event.target instanceof Element ? event.target : null;
  if (root && target !== root && root.contains(target)) {
    while (target && target.parentElement !== root)
      target = target.parentElement;
    if (
      target instanceof HTMLElement &&
      !target.matches(
        '[data-lexical-cursor], [data-lexical-decorator-boundary]'
      )
    ) {
      return target;
    }
  }

  const noteContainerRect = noteContainer.getBoundingClientRect();
  return editor.getEditorState().read(() => {
    const rootKeys = $getRoot().getChildrenKeys();
    if (useEdgeAsDefault) {
      const firstKey = rootKeys[0];
      const lastKey = rootKeys.at(-1);
      const firstNode =
        firstKey === undefined ? null : editor.getElementByKey(firstKey);
      const lastNode =
        lastKey === undefined ? null : editor.getElementByKey(lastKey);

      const [firstNodeRect, lastNodeRect] = [
        firstNode?.getBoundingClientRect(),
        lastNode?.getBoundingClientRect(),
      ];

      if (firstNodeRect && lastNodeRect) {
        const firstNodeZoom = calculateZoomLevel(firstNode);
        const lastNodeZoom = calculateZoomLevel(lastNode);
        if (event.y / firstNodeZoom < firstNodeRect.top) {
          return firstNode;
        } else if (event.y / lastNodeZoom > lastNodeRect.bottom) {
          return lastNode;
        }
      }
    }

    // Pointer in the gutter: root blocks are laid out in vertical document order.
    let low = 0;
    let high = rootKeys.length - 1;
    while (low <= high) {
      const index = Math.floor((low + high) / 2);
      const key = rootKeys[index];
      if (key === undefined) break;
      const elem = editor.getElementByKey(key);
      if (elem === null) break;

      const zoom = calculateZoomLevel(elem);
      const point = new Point(event.x / zoom, event.y / zoom);
      const domRect = Rect.fromDOM(elem);
      const { marginTop, marginBottom } = getCollapsedMargins(elem);
      const rect = domRect.generateNewRect({
        bottom: domRect.bottom + marginBottom,
        left: noteContainerRect.left,
        right: noteContainerRect.right,
        top: domRect.top - marginTop,
      });

      const {
        result,
        reason: { isOnTopSide, isOnBottomSide },
      } = rect.contains(point);

      if (result) return elem;
      if (isOnTopSide) high = index - 1;
      else if (isOnBottomSide) low = index + 1;
      else break;
    }
    return null;
  });
}
