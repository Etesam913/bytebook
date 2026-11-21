import { Collection } from 'react-aria-components/Collection';
import { Header } from 'react-aria-components/Header';
import { Menu, MenuItem, MenuSection } from 'react-aria-components/Menu';
import { Text } from 'react-aria-components/Text';
import type { PaletteItem } from '@/types';
import { SearchExcerpt } from '@components/search-excerpt';
import { Folder } from '@/icons/folder';
import { RenderNoteIcon } from '@/icons/render-note-icon';
import { navigateToPath } from '@utils/routes';
import { usePaletteResults } from './hooks/use-palette-results';
import { usePaletteCommands } from './hooks/use-palette-commands';
import { MotionButton } from '@components/buttons';

export function PaletteResults({
  mode,
  query,
  onCreateNote,
  closeAndRun,
}: {
  query: string;
  mode: 'files' | 'commands';
  onCreateNote: () => void;
  closeAndRun: (action: () => void) => void;
}) {
  const { items: files, search } = usePaletteResults(query, mode === 'files');
  const commands = usePaletteCommands(query, onCreateNote);
  const items =
    mode === 'files'
      ? files
      : [...commands.items, ...commands.noteItems, ...commands.savedItems];

  return (
    <>
      <Menu
        autoFocus="first"
        shouldFocusWrap={false}
        aria-label="Search results"
        aria-busy={search.isSearching}
        className="max-h-[50vh] overflow-y-auto px-2 pb-2 outline-none"
        onAction={(id) => {
          const item = items.find((item) => item.id === id);
          if (!item || item.isDisabled) return;
          const action = item.action;
          switch (action.kind) {
            case 'open-path':
              closeAndRun(() => navigateToPath(action.path));
              break;
            case 'create-note':
              onCreateNote();
              break;
            case 'command':
              closeAndRun(action.run);
              break;
          }
        }}
        renderEmptyState={() => (
          <p className="px-2 py-2 text-sm text-zinc-500 dark:text-zinc-400">
            {mode === 'commands' ? (
              'No commands found.'
            ) : search.isError ? (
              <span className="text-red-500 dark:text-red-400">
                Search is unavailable.
              </span>
            ) : query.trim() ? (
              'No results found.'
            ) : (
              'Your recent files will appear here. Type to search.'
            )}
          </p>
        )}
      >
        {mode === 'files' ? (
          <Collection items={files}>
            {(item) => <PaletteResult item={item} />}
          </Collection>
        ) : (
          <>
            <Collection items={commands.items}>
              {(item) => <PaletteResult item={item} />}
            </Collection>
            {commands.noteItems.length > 0 && (
              <MenuSection>
                <Header className="px-2 pt-2 pb-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Current Note
                </Header>
                <Collection items={commands.noteItems}>
                  {(item) => <PaletteResult item={item} />}
                </Collection>
              </MenuSection>
            )}
            {commands.savedItems.length > 0 && (
              <MenuSection>
                <Header className="px-2 pt-2 pb-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Saved searches
                </Header>
                <Collection items={commands.savedItems}>
                  {(item) => <PaletteResult item={item} />}
                </Collection>
              </MenuSection>
            )}
          </>
        )}
      </Menu>
      {mode === 'commands' && commands.savedSearches.isError && (
        <p
          role="status"
          className="pr-3 pl-4 pb-2 text-xs text-red-500 dark:text-red-400"
        >
          Saved searches are unavailable.
        </p>
      )}
      {mode === 'files' && search.isError && (
        <div className="flex items-center justify-between gap-2 border-t border-zinc-200 px-3 py-1 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          <MotionButton
            className="px-1.5 py-0.5 text-xs"
            onPress={() => void search.refetch()}
            isDisabled={search.isSearching}
          >
            Retry
          </MotionButton>
        </div>
      )}
    </>
  );
}

function PaletteResult({ item }: { item: PaletteItem }) {
  return (
    <MenuItem
      id={item.id}
      isDisabled={item.isDisabled ?? false}
      textValue={item.label}
      className="group data-[disabled]:opacity-50 flex items-center gap-1.5 rounded-md px-2 py-1 outline-none data-[focused]:bg-(--accent-color) data-[focused]:text-white"
      aria-label={
        item.action.kind === 'open-path'
          ? `${item.label} in ${item.description}`
          : item.label
      }
    >
      {item.action.kind === 'open-path' &&
        (item.action.path.type === 'folder' ? (
          <Folder width="1rem" height="1rem" className="shrink-0" />
        ) : (
          <RenderNoteIcon filePath={item.action.path} size="sm" />
        ))}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <Text
            slot="label"
            className="min-w-0 flex-1 truncate text-sm leading-5"
            title={
              item.action.kind === 'open-path'
                ? item.action.path.fullPath
                : item.label
            }
          >
            {item.label}
          </Text>
          <Text
            slot="description"
            className="max-w-[45%] truncate text-xs text-zinc-500 dark:text-zinc-400 group-data-[focused]:text-white/85 dark:group-data-[focused]:text-white/85"
          >
            {item.description}
          </Text>
        </div>
        {item.excerpt && (
          <div className="truncate text-xs leading-4">
            <SearchExcerpt html={item.excerpt} />
          </div>
        )}
      </div>
    </MenuItem>
  );
}
