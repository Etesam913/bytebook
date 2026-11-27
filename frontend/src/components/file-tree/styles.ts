import type { CSSProperties } from 'react';

// `React.CSSProperties` does not admit CSS custom properties, so widen it
// with a template-literal key instead of casting the style object.
type CSSPropertiesWithVariables = CSSProperties & Record<`--${string}`, string>;

// The tree's colors track the app theme via the package's `light-dark()` CSS.
// The background must be opaque — the sticky folder overlay paints rows on top
// of the scrolling list with `--trees-bg` — so match the app background from
// index.html (light rgb(252,252,252) / dark zinc-800).
export const FILE_TREE_HOST_STYLE: CSSPropertiesWithVariables = {
  height: '100%',
  display: 'block',
  // Containing block for the fold animation overlay.
  position: 'relative',
  cursor: 'default',
  '--trees-bg-override': 'light-dark(rgb(252, 252, 252), rgb(39, 39, 42))',
  // App default text color (near-black / zinc-100), not the package's gray.
  '--trees-fg-override': 'light-dark(rgb(9, 9, 11), rgb(244, 244, 245))',
  '--trees-accent-override': 'var(--accent-color)',
  // Match Finder: selections use the full accent color with white text.
  '--trees-selected-bg-override': 'var(--accent-color)',
  '--trees-selected-fg-override': 'white',
  '--trees-font-family-override': 'var(--app-font-family)',
  // text-sm, so rows scale with UI zoom alongside the rest of the app.
  '--trees-font-size-override': '0.875rem',
  '--trees-density-override': 'var(--ui-scale)',
  '--trees-icon-width-override': 'calc(16px * var(--ui-scale))',
  // Align row edges with the px-2 inset of the header and search input.
  '--trees-padding-inline-override': '8px',
};

// Default cursor on rows + context-menu trigger (the only pointer selectors in
// the package's stylesheet). !important is required: the package's base styles
// are an adopted constructed stylesheet, and WebKit does not merge @layer
// ordering with this <style> element, so a normal declaration loses. The model
// captures unsafeCSS at construction — edits here need a full reload (the
// persistent model survives HMR). The sticky rule separates pinned folder rows
// from the rows scrolling underneath (zinc-200 / zinc-700).
export const FILE_TREE_UNSAFE_CSS = `
  [data-item-section='icon'] {
    color: inherit !important;
  }

  /* Pinned rows carry no aria-expanded but are always expanded ancestors. */
  [data-item-type='folder'][aria-expanded='true'],
  [data-item-type='folder'][data-file-tree-sticky-row='true'] {
    --tree-folder-open: 1;
  }

  /* Rows are recycled by index, so animate only the row the user toggled:
     the focused one, or the one a drag is hovering open. */
  @media (prefers-reduced-motion: no-preference) {
    [data-item-type='folder'][tabindex='0'],
    [data-item-type='folder'][data-item-drag-target='true'] {
      --tree-folder-flap-duration: 125ms;
    }
  }

  [data-icon-name='file-tree-icon-chevron'] {
    transform: none !important;
  }

  [data-item-rename-input] {
    caret-color: white !important;
    padding-inline-start: 0 !important;
  }

  [data-type='item'],
  [data-type='context-menu-trigger'] {
    cursor: default !important;
  }

  [data-type='context-menu-trigger'] {
    transition-duration: 0s !important;
  }

  [data-type='item'][data-external-drop-target='true'] {
    background-color: var(--trees-selected-bg) !important;
    color: var(--trees-selected-fg) !important;
    outline: 1px solid var(--trees-focus-ring-color) !important;
    outline-offset: var(--trees-focus-ring-offset) !important;
  }

  :host([data-root-drop-target]) [data-file-tree-virtualized-scroll='true'] {
    outline: 1px solid var(--trees-focus-ring-color) !important;
    outline-offset: -1px !important;
  }

  [data-type='item'][data-item-drag-target='true'] {
    color: var(--trees-selected-fg) !important;
  }

  [data-type='item'][data-item-drag-target='true']
    [data-icon-name='file-tree-icon-chevron'] {
    color: var(--trees-selected-fg) !important;
  }

  [data-file-tree-virtualized-root='true']:has(
    [data-item-selected='true'][data-item-context-hover='true']
  )
    [data-type='context-menu-trigger'],
  [data-file-tree-virtualized-root='true']:has(
    [data-item-selected='true'][data-item-focused='true']
  )
    [data-type='context-menu-trigger'] {
    color: var(--trees-selected-fg) !important;
  }

  [data-type='context-menu-trigger'][data-visible='true'] {
    color: var(--trees-selected-fg) !important;
  }

  [data-file-tree-sticky-overlay-content="true"] {
    border-bottom: 1px solid light-dark(rgb(228, 228, 231), rgb(63, 63, 70));
  }

  /* Prevent an empty scrollbar gutter on macOS and keep insets symmetric. */
  [data-file-tree-virtualized-scroll="true"] {
    scrollbar-gutter: auto !important;
    padding-inline: max(
      calc(var(--trees-padding-inline) - var(--trees-item-margin-x)),
      0px
    ) !important;
    /* Blank space past the last row so a full tree still has a root drop zone. */
    padding-bottom: var(--trees-item-height) !important;
  }
`;
