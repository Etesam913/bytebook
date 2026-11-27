import type { FileTree as PierreFileTree } from '@pierre/trees';
import { getShadowRoot, getTreeHost, isDirectoryHandle } from './model-utils';

// Animates a folder opening or closing. The tree is virtualized, so its real
// rows never move: an overlay of row copies plays the motion on top of them.

const FOLD_DURATION_MS = 200;
const FOLD_EASING = 'cubic-bezier(0.25, 1, 0.5, 1)';
// Above the package's sticky overlay (z-index 4) inside the tree host.
const OVERLAY_Z_INDEX = 5;
// Positions closer than this count as the same place.
const POSITION_TOLERANCE_PX = 1;

// A copy of one row, and where the original was on screen.
type RowCopy = {
  element: HTMLElement;
  rect: DOMRect;
  isSticky: boolean;
  isInsideFolder: boolean;
};

// The part of the tree under a folder row at one moment: its bounds on screen
// and a copy of every row painted inside them.
type AreaBelowFolder = {
  top: number;
  bottom: number;
  left: number;
  width: number;
  rows: RowCopy[];
};

export type FoldSnapshot = {
  path: string;
  wasExpanded: boolean;
  before: AreaBelowFolder;
};

// Step 1. Call when the model reports a toggle, before the tree re-renders,
// to copy the rows that are about to change.
export function captureFoldSnapshot({
  model,
  path,
  wasExpanded,
}: {
  model: PierreFileTree;
  path: string;
  wasExpanded: boolean;
}): FoldSnapshot | null {
  const before = readAreaBelowFolder(model, path);
  return before ? { path, wasExpanded, before } : null;
}

// Step 2. Call once the tree has rendered the toggle. Returns a function that
// stops the animation, or null when there is nothing to animate.
export function playFoldAnimation(
  model: PierreFileTree,
  { path, wasExpanded, before }: FoldSnapshot
): (() => void) | null {
  const item = model.getItem(path);
  const scroll = getScrollElement(model);
  const host = getTreeHost(model);
  const shadowRoot = getShadowRoot(model);
  if (!item || !isDirectoryHandle(item)) return null;
  if (!scroll || !host || !shadowRoot) return null;
  if (item.isExpanded() === wasExpanded) return null;

  const after = readAreaBelowFolder(model, path);
  if (!after) return null;
  // A toggle that also moved the folder (a scroll clamp) leaves no fixed edge
  // to animate from, so let it land instantly.
  if (Math.abs(after.top - before.top) > POSITION_TOLERANCE_PX) return null;

  // Two pictures of the same area: the rows under the folder while it is open
  // stay still, and the rows under it while closed slide over them.
  const isOpening = !wasExpanded;
  const open = isOpening ? after : before;
  const closed = isOpening ? before : after;
  const distance = getOpenContentHeight(open);
  if (distance < POSITION_TOLERANCE_PX) return null;

  showCurrentSelection(model, before.rows);
  const overlay = createOverlay(host, after);
  const closedLayer = createLayer(closed.rows, after);
  overlay.append(createLayer(open.rows, after), closedLayer);
  shadowRoot.append(overlay);

  // Offset 0 is the closed position; `distance` clears the open content.
  const offsets = isOpening ? [0, distance] : [distance, 0];
  const animation = closedLayer.animate(
    offsets.map((offset) => ({ transform: `translateY(${offset}px)` })),
    { duration: FOLD_DURATION_MS, easing: FOLD_EASING, fill: 'both' }
  );

  // The overlay pictures one scroll position and one set of rows.
  const stopWatching = watchForTreeChange({ model, scroll, onChange: stop });
  animation.addEventListener('finish', stop);

  function stop() {
    stopWatching();
    animation.cancel();
    overlay.remove();
  }
  return stop;
}

// ── Reading the tree ──────────────────────────────────────────────────

function getScrollElement(model: PierreFileTree): HTMLElement | null {
  return (
    getShadowRoot(model)?.querySelector<HTMLElement>(
      '[data-file-tree-virtualized-scroll="true"]'
    ) ?? null
  );
}

// Null when the folder row is off screen or has no visible room under it.
function readAreaBelowFolder(
  model: PierreFileTree,
  folderPath: string
): AreaBelowFolder | null {
  const scroll = getScrollElement(model);
  if (!scroll) return null;
  const visibleRows = getVisibleRows(scroll);
  const folderRow = findFolderRow(visibleRows, folderPath);
  if (!folderRow) return null;

  const scrollRect = scroll.getBoundingClientRect();
  const viewportTop = scrollRect.top + scroll.clientTop;
  const top = folderRow.getBoundingClientRect().bottom;
  const bottom = viewportTop + scroll.clientHeight;
  if (top <= viewportTop || top >= bottom) return null;

  const rows: RowCopy[] = [];
  for (const row of visibleRows) {
    if (row === folderRow) continue;
    const rect = row.getBoundingClientRect();
    if (rect.bottom <= top || rect.top >= bottom) continue;
    rows.push({
      element: copyRow(row),
      rect,
      isSticky: isStickyRow(row),
      isInsideFolder: (row.dataset.itemPath ?? '').startsWith(folderPath),
    });
  }
  return {
    top,
    bottom,
    left: scrollRect.left + scroll.clientLeft,
    width: scroll.clientWidth,
    rows,
  };
}

function isStickyRow(row: HTMLElement): boolean {
  return row.dataset.fileTreeStickyRow === 'true';
}

// Rows the user can actually see: parked rows are invisible placeholders, and
// the sticky overlay stays mounted but hidden while scrolled to the top.
function getVisibleRows(scroll: HTMLElement): HTMLElement[] {
  const stickyOverlay = scroll.querySelector(
    '[data-file-tree-sticky-overlay="true"]'
  );
  const isStickyHidden =
    stickyOverlay !== null &&
    getComputedStyle(stickyOverlay).visibility === 'hidden';
  return [...scroll.querySelectorAll<HTMLElement>('[data-type="item"]')].filter(
    (row) =>
      row.dataset.itemParked !== 'true' && !(isStickyHidden && isStickyRow(row))
  );
}

// A pinned folder has no flow row, so its sticky row is the one on screen.
function findFolderRow(rows: HTMLElement[], path: string): HTMLElement | null {
  const matches = rows.filter((row) => row.dataset.itemPath === path);
  return matches.find(isStickyRow) ?? matches[0] ?? null;
}

function copyRow(row: HTMLElement): HTMLElement {
  const copy = row.cloneNode(true) as HTMLElement;
  // The focused row's id backs aria-activedescendant and must stay unique.
  copy.removeAttribute('id');
  return copy;
}

// How far the open folder's content reaches below it: up to the first row
// that is not inside the folder, the end of the list, or the viewport bottom.
function getOpenContentHeight(open: AreaBelowFolder): number {
  // Pinned rows float over the list, so only flow rows mark where it ends.
  const flowRows = open.rows.filter((row) => !row.isSticky);
  const firstRowAfterFolder = flowRows.find((row) => !row.isInsideFolder);
  const contentEnd =
    firstRowAfterFolder?.rect.top ??
    Math.max(...flowRows.map((row) => row.rect.bottom));
  return Math.min(open.bottom, Math.max(open.top, contentEnd)) - open.top;
}

// ── Building the overlay ──────────────────────────────────────────────

// The toggle also moves selection and focus. Copies taken beforehand would
// keep showing the old state until the animation ends, so bring them in line.
function showCurrentSelection(model: PierreFileTree, rows: RowCopy[]) {
  const selectedPaths = new Set(model.getSelectedPaths());
  const focusedPath = model.getFocusedPath();
  for (const { element } of rows) {
    const path = element.dataset.itemPath ?? '';
    if (selectedPaths.has(path)) element.dataset.itemSelected = 'true';
    else delete element.dataset.itemSelected;
    if (path !== focusedPath) delete element.dataset.itemFocused;
    delete element.dataset.itemContextHover;
  }
}

// An empty frame covering the area; it clips its layers to the tree viewport.
function createOverlay(host: Element, area: AreaBelowFolder): HTMLElement {
  const hostRect = host.getBoundingClientRect();
  const overlay = document.createElement('div');
  overlay.dataset.fileTreeFoldOverlay = 'true';
  // A picture only: clicks, focus and screen readers go to the real rows.
  overlay.inert = true;
  overlay.setAttribute('aria-hidden', 'true');
  Object.assign(overlay.style, {
    position: 'absolute',
    top: `${area.top - hostRect.top}px`,
    left: `${area.left - hostRect.left}px`,
    width: `${area.width}px`,
    height: `${area.bottom - area.top}px`,
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: String(OVERLAY_Z_INDEX),
  });
  return overlay;
}

// An opaque sheet the size of the overlay, with each row copy placed where
// the original was on screen.
function createLayer(rows: RowCopy[], area: AreaBelowFolder): HTMLElement {
  const layer = document.createElement('div');
  Object.assign(layer.style, {
    position: 'absolute',
    inset: '0',
    backgroundColor: 'var(--trees-bg)',
    // Rows z-index their selection and truncation markers; keep that inside
    // the layer so nothing in a lower layer paints through the one above.
    isolation: 'isolate',
  });
  for (const { element, rect, isSticky } of rows) {
    Object.assign(element.style, {
      position: 'absolute',
      top: `${rect.top - area.top}px`,
      left: `${rect.left - area.left}px`,
      right: 'auto',
      width: `${rect.width}px`,
      margin: '0',
      // Pinned rows keep painting over the rows scrolled beneath them.
      zIndex: isSticky ? String(OVERLAY_Z_INDEX) : '',
    });
    layer.append(element);
  }
  return layer;
}

// Calls `onChange` when the tree scrolls or its paths change; returns a
// function that stops watching.
function watchForTreeChange({
  model,
  scroll,
  onChange,
}: {
  model: PierreFileTree;
  scroll: HTMLElement;
  onChange: () => void;
}): () => void {
  // Compare positions: the toggle's own scroll event can still arrive late.
  const startScrollTop = scroll.scrollTop;
  const onScroll = () => {
    if (scroll.scrollTop !== startScrollTop) onChange();
  };
  scroll.addEventListener('scroll', onScroll, { passive: true });
  const unsubscribe = model.onMutation('*', onChange);
  return () => {
    scroll.removeEventListener('scroll', onScroll);
    unsubscribe();
  };
}
