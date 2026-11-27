import { useEffect, useRef, useState } from 'react';
import {
  Virtuoso,
  type ItemProps,
  type ListProps,
  type VirtuosoHandle,
} from 'react-virtuoso';
import { createFilePath } from '@utils/path';
import { cn } from '@utils/string-formatting';
import { getSelectionRange, toggleSelection } from '@utils/selection';
import { prepareFileTreeInput } from '@pierre/trees';
import { FileTree, useFileTree } from '@pierre/trees/react';
import { addAncestorDirectoryPaths } from '@utils/search';
import { Loader } from '@/icons/loader';
import { RenderNoteIcon } from '@/icons/render-note-icon';
import {
  clearStaleTreeSelection,
  navigateToTreePath,
} from '../model/model-utils';
import { SHARED_TREE_OPTIONS } from '../tree-options';
import { useTreeRowHeight } from '../hooks/use-tree-row-height';
import { TreeNameTooltip } from './tree-name-tooltip';
import { useTreeSearchResultsContextMenu } from '../hooks/use-tree-search-results-context-menu';
import { TreeContextMenu } from './tree-context-menu';

function TreeMessage({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="px-3 py-2 text-sm text-zinc-500 dark:text-zinc-400"
    >
      {children}
    </div>
  );
}

// The ephemeral tree shown while a filter-syntax query is active. Navigation
// and metadata actions only. The canonical tree stays mounted (hidden) with
// its state intact.
export function FilteredFileTree({
  paths,
  isSorted,
  isLoading,
  hostStyle,
  routeTargetPath,
}: {
  paths: string[] | undefined;
  isSorted: boolean;
  isLoading: boolean;
  hostStyle: React.CSSProperties;
  routeTargetPath: string | null;
}) {
  if (isLoading && !paths) {
    return (
      <div
        role="status"
        aria-label="Loading filtered files…"
        className="flex justify-center py-3 text-zinc-500 dark:text-zinc-400"
      >
        <Loader width="1.25rem" height="1.25rem" />
      </div>
    );
  }

  if (!paths || paths.length === 0) {
    return <TreeMessage>No matching files</TreeMessage>;
  }
  if (isSorted) {
    return (
      <SortedFileResults
        key={paths.join('\n')}
        paths={paths}
        routeTargetPath={routeTargetPath}
      />
    );
  }

  const treePaths = addAncestorDirectoryPaths(paths);
  return (
    // The key remounts a fresh ephemeral model per result set — filtered sets
    // are small, rebuild is cheap, and it sidesteps model diffing entirely.
    <FilteredTreeHost
      key={treePaths.join('\n')}
      treePaths={treePaths}
      hostStyle={hostStyle}
      routeTargetPath={routeTargetPath}
    />
  );
}

function FilteredTreeHost({
  treePaths,
  hostStyle,
  routeTargetPath,
}: {
  treePaths: string[];
  hostStyle: React.CSSProperties;
  routeTargetPath: string | null;
}) {
  const { model } = useFileTree({
    preparedInput: prepareFileTreeInput(treePaths),
    initialExpansion: 'open',
    initialSelectedPaths: routeTargetPath ? [routeTargetPath] : [],
    ...SHARED_TREE_OPTIONS,
    renaming: false,
    onSelectionChange: (selectedPaths) => {
      if (selectedPaths.length !== 1) return;
      const path = selectedPaths[0];
      if (path !== undefined) navigateToTreePath(path);
    },
  });

  useEffect(() => {
    clearStaleTreeSelection(model, routeTargetPath);
  }, [model, routeTargetPath]);

  useTreeRowHeight(model);

  return (
    <div className="contents">
      <FileTree
        model={model}
        style={hostStyle}
        renderContextMenu={(item, context) => (
          <TreeContextMenu
            item={item}
            context={context}
            selectedPaths={model.getSelectedPaths()}
          />
        )}
      />
      <TreeNameTooltip model={model} />
    </div>
  );
}

// Remove Virtuoso's intermediate wrapper divs from the accessibility tree so
// role="option" elements are direct semantic children of role="listbox".
const sortedResultsComponents = {
  List: ({ children, ...props }: ListProps) => (
    <div {...props} role="presentation">
      {children}
    </div>
  ),
  Item: ({ children, ...props }: ItemProps<string>) => (
    <div {...props} role="presentation">
      {children}
    </div>
  ),
};

function SortedFileResults({
  paths,
  routeTargetPath,
}: {
  paths: string[];
  routeTargetPath: string | null;
}) {
  const listRef = useRef<VirtuosoHandle>(null);
  const linksRef = useRef(new Map<string, HTMLAnchorElement>());
  const [focusedPath, setFocusedPath] = useState<string | null>(null);
  const [selectedPaths, setSelectedPaths] = useState<string[]>(
    routeTargetPath && paths.includes(routeTargetPath) ? [routeTargetPath] : []
  );
  const anchorPath = useRef<string | null>(
    routeTargetPath && paths.includes(routeTargetPath)
      ? routeTargetPath
      : (paths[0] ?? null)
  );

  const openContextMenu = useTreeSearchResultsContextMenu();

  function selectPath(
    path: string,
    modifiers: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }
  ) {
    setSelectedPaths((selected) => {
      if (modifiers.shiftKey) {
        return getSelectionRange({
          items: paths,
          anchor: anchorPath.current,
          target: path,
        });
      }
      if (modifiers.metaKey || modifiers.ctrlKey) {
        return [...toggleSelection(selected, path)];
      }
      return [path];
    });
    if (!modifiers.shiftKey) anchorPath.current = path;
  }

  function openResultContextMenu({
    path,
    x,
    y,
  }: {
    path: string;
    x: number;
    y: number;
  }) {
    if (!selectedPaths.includes(path)) {
      setSelectedPaths([path]);
      anchorPath.current = path;
    }
    openContextMenu({ path, selectedPaths, x, y });
  }

  function selectAndNavigate(
    path: string,
    event: React.MouseEvent | React.KeyboardEvent
  ) {
    event.preventDefault();
    selectPath(path, event);
    if (!event.shiftKey && !event.metaKey && !event.ctrlKey)
      navigateToTreePath(path);
  }

  function moveResultFocus(event: React.KeyboardEvent, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    let nextIndex: number;
    switch (event.key) {
      case 'ArrowDown':
        nextIndex = Math.min(index + 1, paths.length - 1);
        break;
      case 'ArrowUp':
        nextIndex = Math.max(index - 1, 0);
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = paths.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const nextPath = paths[nextIndex];
    if (nextPath === undefined) return;

    if (event.shiftKey) selectPath(nextPath, event);
    else anchorPath.current = nextPath;
    setFocusedPath(nextPath);

    // Mount the virtualized row before focusing it.
    listRef.current?.scrollIntoView({
      index: nextIndex,
      done: () =>
        linksRef.current.get(nextPath)?.focus({ preventScroll: true }),
    });
  }

  function handleResultKeyDown(
    event: React.KeyboardEvent<HTMLAnchorElement>,
    { path, index }: { path: string; index: number }
  ) {
    if (
      event.key === 'ContextMenu' ||
      (event.shiftKey && event.key === 'F10')
    ) {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      openResultContextMenu({ path, x: rect.left, y: rect.bottom });
      return;
    }
    if (event.key === ' ' && !event.altKey) {
      selectAndNavigate(path, event);
      return;
    }
    moveResultFocus(event, index);
  }

  const tabStopPath =
    focusedPath && paths.includes(focusedPath)
      ? focusedPath
      : routeTargetPath && paths.includes(routeTargetPath)
        ? routeTargetPath
        : paths[0];

  return (
    <Virtuoso
      ref={listRef}
      role="listbox"
      aria-multiselectable="true"
      aria-label="Sorted files"
      data={paths}
      components={sortedResultsComponents}
      overscan={{ main: 300, reverse: 300 }}
      style={{ height: 0, flexGrow: 1 }}
      computeItemKey={(_, path) => path}
      itemContent={(index, path) => {
        const filePath = createFilePath(path);
        if (!filePath) return null;
        const isActive = selectedPaths.includes(path);
        return (
          <a
            ref={(node) => {
              if (node) linksRef.current.set(path, node);
              else linksRef.current.delete(path);
            }}
            role="option"
            aria-selected={isActive}
            tabIndex={path === tabStopPath ? 0 : -1}
            onDragStart={(event) => event.preventDefault()}
            onContextMenu={(event) => {
              event.preventDefault();
              openResultContextMenu({
                path,
                x: event.clientX,
                y: event.clientY,
              });
            }}
            onFocus={() => setFocusedPath(path)}
            onClick={(event) => selectAndNavigate(path, event)}
            onKeyDown={(event) => handleResultKeyDown(event, { path, index })}
            href={filePath.encodedFileUrl}
            aria-current={path === routeTargetPath ? 'page' : undefined}
            title={path}
            className={cn(
              'flex cursor-default items-center gap-1.5 px-2 py-1 text-sm transition-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--accent-color)',
              isActive
                ? 'bg-(--accent-color) text-white'
                : 'hover:bg-[color-mix(in_lab,var(--accent-color)_8%,rgb(252,252,252))] dark:hover:bg-[color-mix(in_lab,var(--accent-color)_10%,rgb(39,39,42))]'
            )}
          >
            <span aria-hidden="true" className="shrink-0">
              <RenderNoteIcon filePath={filePath} size="sm" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">{filePath.note}</span>
              <span
                className={cn(
                  'block truncate text-xs',
                  isActive
                    ? 'text-white/85'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                {filePath.folder || '/'}
              </span>
            </span>
          </a>
        );
      }}
    />
  );
}
