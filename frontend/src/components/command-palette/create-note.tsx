import { useState } from 'react';
import { motion } from 'motion/react';
import {
  PALETTE_INPUT_LAYOUT_ID,
  PALETTE_INPUT_TRANSITION,
} from './palette-body';
import { Autocomplete, useFilter } from 'react-aria-components/Autocomplete';
import { Menu, MenuItem } from 'react-aria-components/Menu';
import { AppSearchField } from '@components/input';
import { MotionIconButton, MotionButton } from '@components/buttons';
import { getDefaultButtonVariants } from '@/animations';
import { useAllPaths } from '@hooks/all-paths';
import { useRecentItemFromRoute } from '@hooks/routes';
import { getPlaceholderPath } from '@components/file-tree/model/create';
import { splitPathSegments, stripTrailingSlash } from '@utils/path';
import { CircleArrowLeft } from '@/icons/circle-arrow-left';
import { Folder } from '@/icons/folder';
import { Loader } from '@/icons/loader';

export function CreateNote({
  isPending,
  error,
  onSubmit,
  onBack,
  onShowFiles,
}: {
  isPending: boolean;
  error: Error | null;
  onSubmit: (data: { title: string; parent: string }) => Promise<void>;
  onBack: () => void;
  onShowFiles: () => void;
}) {
  const routeItem = useRecentItemFromRoute();
  const { data: paths, isPending: isLoading, isError, refetch } = useAllPaths();
  const [query, setQuery] = useState('');
  const { contains } = useFilter({ sensitivity: 'base' });
  const currentFolder =
    routeItem?.type === 'folder'
      ? stripTrailingSlash(routeItem.fullPath)
      : routeItem?.folder;
  const folders = (paths ?? [])
    .filter((path) => path.endsWith('/'))
    .map((path) => ({ id: stripTrailingSlash(path) }));
  const matchingFolders = folders.filter((folder) =>
    contains(folder.id, query)
  );
  const items = [
    ...matchingFolders.filter((folder) => folder.id === currentFolder),
    ...matchingFolders.filter((folder) => folder.id !== currentFolder),
  ];

  return (
    <>
      <Autocomplete inputValue={query} onInputChange={setQuery}>
        <div className="flex items-center gap-2 p-2">
          <MotionIconButton
            {...getDefaultButtonVariants({ disabled: isPending })}
            aria-label="Back"
            onPress={onBack}
            isDisabled={isPending}
            className="shrink-0"
          >
            <CircleArrowLeft />
          </MotionIconButton>
          <motion.div
            layoutId={PALETTE_INPUT_LAYOUT_ID}
            layout="position"
            transition={PALETTE_INPUT_TRANSITION}
            className="min-w-0 flex-1"
          >
            <AppSearchField
              autoFocus
              aria-label="Destination folder"
              placeholder="Select a folder to create the note in"
              isDisabled={isPending}
              autoComplete="off"
            />
          </motion.div>
        </div>
        <Menu
          autoFocus="first"
          aria-label="Destination folders"
          items={items}
          disabledKeys={isPending ? items.map((item) => item.id) : []}
          className="max-h-[50vh] overflow-y-auto px-2 pb-2 outline-none"
          onAction={(id) => {
            if (isPending || !paths) return;
            const parent = String(id);
            const existing = new Set(paths);
            const placeholder = getPlaceholderPath({
              parentPath: `${parent}/`,
              itemType: 'file',
              hasItem: (path) => existing.has(path),
            });
            const title = splitPathSegments(placeholder).at(-1)!;
            void onSubmit({ title, parent });
          }}
          renderEmptyState={() => (
            <p className="px-2 py-2 text-sm text-zinc-500 dark:text-zinc-400">
              {isLoading
                ? 'Loading folders…'
                : isError
                  ? 'Could not load folders.'
                  : folders.length === 0
                    ? 'Create a folder before adding a note.'
                    : 'No folders found.'}
            </p>
          )}
        >
          {(folder) => (
            <MenuItem
              id={folder.id}
              textValue={folder.id}
              className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-sm outline-none data-[focused]:bg-(--accent-color) data-[focused]:text-white"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Folder width="1rem" height="1rem" className="shrink-0" />
                <span className="truncate" title={folder.id}>
                  {folder.id}
                </span>
              </span>
              {folder.id === currentFolder && (
                <span className="shrink-0">Current folder</span>
              )}
            </MenuItem>
          )}
        </Menu>
      </Autocomplete>
      {error && (
        <p role="alert" className="px-3 pb-2 text-sm text-red-500">
          {error.message}
        </p>
      )}
      {(isPending || isError || (!isLoading && folders.length === 0)) && (
        <div className="flex items-center justify-between gap-2 border-t border-zinc-200 px-3 py-1 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          {isPending && (
            <span role="status" className="flex items-center gap-2">
              <Loader width="1rem" height="1rem" />
              Creating note…
            </span>
          )}
          {isError && (
            <MotionButton onPress={() => void refetch()}>Retry</MotionButton>
          )}
          {!isLoading && !isError && folders.length === 0 && (
            <MotionButton onPress={onShowFiles}>Open file sidebar</MotionButton>
          )}
        </div>
      )}
    </>
  );
}
