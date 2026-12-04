import { AriaRouter } from '@components/aria-router';
import { AppMotionProvider } from '@components/motion-provider';
import { useRef } from 'react';
import { FOLDER_CONTENT_CLASS_NAME, FOLDER_GRID_CLASS_NAME } from './styles';
import {
  VirtuosoGrid,
  type GridItemProps,
  type GridListProps,
  type ScrollerProps,
} from 'react-virtuoso';
import { Loader } from '@/icons/loader';
import { FolderOpen } from '@/icons/folder-open';
import {
  useSlideAnimationControls,
  useToggleSidebarEvent,
} from '@hooks/file-maximize';
import {
  type FolderPath,
  createFilePath,
  createFolderPath,
  stripTrailingSlash,
} from '@utils/path';
import { NotFound } from '@components/not-found';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { cn } from '@utils/string-formatting';
import { useAllPaths } from '@hooks/all-paths';
import {
  FolderRendererCard,
  type FolderRendererItem,
} from './folder-renderer-card';
import { FolderRendererCreateItemCard } from './folder-renderer-create-item-card';
import { FolderRendererHeader } from './folder-renderer-header';
import { useFolderRendererDrop } from './hooks/use-folder-renderer-drop';
import { usePreventBoundaryOverscrollFlicker } from '@hooks/scroll';

const folderGridComponents = {
  Footer: () => <div className="h-6" />,
  Scroller: ({ children, ...props }: ScrollerProps) => (
    <div {...props} className="h-full w-full overflow-y-auto">
      {children}
    </div>
  ),
  List: ({ children, className, ...props }: GridListProps) => (
    <div
      {...props}
      role="list"
      className={cn(
        FOLDER_CONTENT_CLASS_NAME,
        FOLDER_GRID_CLASS_NAME,
        className
      )}
    >
      {children}
    </div>
  ),
  Item: ({ children, ...props }: GridItemProps) => (
    <div {...props} role="listitem" className="min-w-0">
      {children}
    </div>
  ),
};

/**
 * Extracts the direct children of `folderPath` from the full vault path list
 * (already in tree display order — folders carry a trailing slash).
 */
function getFolderItems(
  allPaths: readonly string[],
  folderPath: FolderPath
): FolderRendererItem[] {
  const childPrefix = folderPath.fullPath;
  return allPaths.flatMap((path): FolderRendererItem[] => {
    const trimmed = stripTrailingSlash(path);
    if (!trimmed.startsWith(childPrefix)) return [];
    // Direct children only — deeper descendants contain another slash.
    if (trimmed.slice(childPrefix.length).includes('/')) return [];

    if (path.endsWith('/')) {
      const entryFolderPath = createFolderPath(trimmed);
      if (!entryFolderPath) return [];
      return [
        {
          id: path,
          type: 'folder',
          name: entryFolderPath.folder,
          path: entryFolderPath,
        },
      ];
    }
    const entryFilePath = createFilePath(trimmed);
    if (!entryFilePath) return [];
    return [
      {
        id: path,
        type: 'file',
        name: entryFilePath.note,
        path: entryFilePath,
      },
    ];
  });
}

/**
 * Renders a folder's direct children as a card grid. The items come straight
 * from the same `GetAllPaths` query that feeds the sidebar tree (invalidated
 * by `useAllPathsInvalidation` on every file-watcher event), so there is no
 * per-folder pagination or fetching to manage.
 */
export function FolderRenderer({ folderPath }: { folderPath: FolderPath }) {
  const { ref: slideRef, controls: animationControls } =
    useSlideAnimationControls();
  useToggleSidebarEvent(animationControls);
  const internalListRef = useRef<HTMLElement | null>(null);
  usePreventBoundaryOverscrollFlicker({ scrollElementRef: internalListRef });

  const { data: allPaths, isLoading } = useAllPaths();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const { isDropActive, dragProps } = useFolderRendererDrop({
    folderPath,
    containerRef,
  });

  if (allPaths && !allPaths.includes(folderPath.fullPath)) {
    return <NotFound kind="folder" />;
  }

  const items = getFolderItems(allPaths ?? [], folderPath);

  const gridComponents = {
    ...folderGridComponents,
    Header: () => (
      <div>
        <FolderRendererHeader
          folderPath={folderPath}
          animationControls={animationControls}
        />
        <FolderRendererCreateItemCard folderPath={folderPath} />
        {items.length === 0 && (
          <div className={FOLDER_CONTENT_CLASS_NAME}>
            <div className="flex flex-col items-center rounded-lg border border-dashed border-zinc-200 px-4 py-12 text-center dark:border-zinc-700">
              <FolderOpen
                width="2rem"
                height="2rem"
                className="mb-3 text-zinc-400 dark:text-zinc-500"
              />
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                This folder is empty
              </p>
              <p className="mt-1 max-w-xs text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                Create a note or folder, or drop files and folders here to get
                started.
              </p>
            </div>
          </div>
        )}
      </div>
    ),
  };

  return (
    <AriaRouter>
      <AppMotionProvider>
        <div
          ref={slideRef}
          className="@container flex h-full min-w-0 flex-1 flex-col w-full"
        >
          <div
            ref={containerRef}
            id="folder-container"
            data-file-drop-target
            className="relative flex min-h-0 min-w-0 flex-1 flex-col"
            {...dragProps}
          >
            {isLoading ? (
              <m.div
                role="status"
                aria-label="Loading folder…"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="mb-[25%] flex flex-1 items-center justify-center"
              >
                <Loader width="1.25rem" height="1.25rem" />
              </m.div>
            ) : (
              <div className="min-h-0 min-w-0 flex-1">
                <VirtuosoGrid
                  scrollerRef={(node) => {
                    const element = node instanceof HTMLElement ? node : null;
                    internalListRef.current = element;
                  }}
                  style={{ height: '100%' }}
                  data={items}
                  computeItemKey={(_, item) => item.id}
                  components={gridComponents}
                  itemContent={(_, item) => <FolderRendererCard item={item} />}
                />
              </div>
            )}
            <AnimatePresence>
              {isDropActive && (
                <m.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="pointer-events-none absolute inset-3 z-50 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-(--accent-color) bg-zinc-50/85 backdrop-blur-xs dark:bg-zinc-850/85"
                >
                  <FolderOpen
                    width="2.5rem"
                    height="2.5rem"
                    className="text-(--accent-color)"
                  />
                  <p className="mt-2.5 text-base font-semibold text-zinc-900 dark:text-zinc-50">
                    Add to &quot;{folderPath.folder}&quot;
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Drop files or folders to add to this folder
                  </p>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </AppMotionProvider>
    </AriaRouter>
  );
}
