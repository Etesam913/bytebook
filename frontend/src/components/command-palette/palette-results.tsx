import { Collection } from 'react-aria-components/Collection';
import { Header } from 'react-aria-components/Header';
import { Menu, MenuItem, MenuSection } from 'react-aria-components/Menu';
import { Keyboard } from 'react-aria-components/Keyboard';
import { Text } from 'react-aria-components/Text';
import type { PaletteItem } from '@/types';
import { SearchExcerpt } from '@components/search-excerpt';
import { Folder } from '@/icons/folder';
import { Magnifier } from '@/icons/magnifier';
import { RenderNoteIcon } from '@/icons/render-note-icon';
import { navigateToPath } from '@utils/routes';
import { usePaletteResults } from './hooks/use-palette-results';
import { usePaletteCommands } from './hooks/use-palette-commands';
import { MotionButton } from '@components/buttons';
import { Loader } from '@/icons/loader';
import { cn } from '@utils/string-formatting';

export function PaletteResults({
  mode,
  query,
  openFileSearch,
  closeAndRun,
}: {
  query: string;
  mode: 'files' | 'commands';
  openFileSearch: (query: string) => void;
  closeAndRun: (action: () => void) => void;
}) {
  const { items: files, search } = usePaletteResults(query, mode === 'files');
  const commands = usePaletteCommands(query);
  const { currentSection } = commands;

  const searchItem: PaletteItem | null =
    mode === 'commands' && query.trim()
      ? {
          id: 'search-files',
          label: `Search “${query}”`,
          description: '',
          action: { kind: 'search-files', query, icon: Magnifier },
        }
      : null;
  const items =
    mode === 'files'
      ? files
      : [
          ...commands.items,
          ...(currentSection?.items ?? []),
          ...commands.savedItems,
          ...(searchItem ? [searchItem] : []),
        ];

  const searchFailed = mode === 'files' && search.isError;
  let emptyMessage = '';

  // Only the first search spins; later keystrokes keep the previous results.
  const isLoading =
    items.length === 0 &&
    !searchFailed &&
    mode === 'files' &&
    search.isSearching &&
    !search.data;

  if (items.length === 0 && !searchFailed && !isLoading) {
    if (mode === 'commands') emptyMessage = 'No commands found.';
    else if (query.trim()) emptyMessage = 'No results found.';
    else emptyMessage = 'Your recent files will appear here. Type to search.';
  }

  return (
    <>
      <Menu
        autoFocus="first"
        shouldFocusWrap={false}
        aria-label={mode === 'files' ? 'Search results' : 'Commands'}
        aria-busy={mode === 'files' && search.isSearching}
        className="max-h-[50vh] overflow-y-auto px-2 pb-2 outline-none"
        onAction={(id) => {
          const item = items.find((item) => item.id === id);
          if (!item || item.isDisabled) return;
          const action = item.action;
          switch (action.kind) {
            case 'open-path':
              closeAndRun(() => navigateToPath(action.path));
              break;
            case 'command':
              closeAndRun(action.run);
              break;
            case 'search-files':
              openFileSearch(action.query);
              break;
          }
        }}
      >
        {mode === 'files' ? (
          <Collection items={files}>
            {(item) => <PaletteResult item={item} />}
          </Collection>
        ) : (
          <>
            {commands.items.length > 0 && (
              <MenuSection className="group/palette-section">
                <Header className="px-2 pt-2 pb-1 text-xs text-zinc-500 group-first/palette-section:pt-0 dark:text-zinc-400">
                  General
                </Header>
                <Collection items={commands.items}>
                  {(item) => <PaletteResult item={item} />}
                </Collection>
              </MenuSection>
            )}
            {currentSection && currentSection.items.length > 0 && (
              <MenuSection className="group/palette-section">
                <Header className="px-2 pt-2 pb-1 text-xs text-zinc-500 group-first/palette-section:pt-0 dark:text-zinc-400">
                  {currentSection.label}
                </Header>
                <Collection items={currentSection.items}>
                  {(item) => <PaletteResult item={item} />}
                </Collection>
              </MenuSection>
            )}
            {commands.savedItems.length > 0 && (
              <MenuSection className="group/palette-section">
                <Header className="px-2 pt-2 pb-1 text-xs text-zinc-500 group-first/palette-section:pt-0 dark:text-zinc-400">
                  Saved searches
                </Header>
                <Collection items={commands.savedItems}>
                  {(item) => <PaletteResult item={item} />}
                </Collection>
              </MenuSection>
            )}
            {searchItem && <PaletteResult item={searchItem} />}
          </>
        )}
      </Menu>
      <p
        role="status"
        className={cn(
          'px-2 pb-2 text-sm text-zinc-500 dark:text-zinc-400 empty:absolute empty:p-0',
          mode === 'files' ? 'pt-0.5' : 'pt-2'
        )}
      >
        {isLoading ? (
          <span className="flex justify-center pt-1 pb-1">
            <Loader />
            <span className="sr-only">Loading results</span>
          </span>
        ) : (
          emptyMessage
        )}
      </p>
      <p
        role="alert"
        className="px-2 py-2 text-sm text-red-500 dark:text-red-400 empty:absolute empty:p-0"
      >
        {searchFailed && 'Search is unavailable.'}
      </p>
      {mode === 'commands' && commands.savedSearches.isError && (
        <p
          role="status"
          className="pr-3 pl-4 pb-2 text-xs text-red-500 dark:text-red-400"
        >
          Saved searches are unavailable.
        </p>
      )}
      {searchFailed && (
        <div className="flex items-center justify-between gap-2 border-t border-zinc-200 px-3 py-1 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          <MotionButton
            scale={false}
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
      className="group data-disabled:opacity-50 flex items-center gap-1.5 rounded-md px-2 py-1 outline-none data-focused:bg-(--accent-color) data-focused:text-white"
    >
      {item.action.kind !== 'open-path' ? (
        <span aria-hidden="true" className="shrink-0">
          <item.action.icon width="1rem" height="1rem" />
        </span>
      ) : item.action.path.type === 'folder' ? (
        <Folder width="1rem" height="1rem" className="shrink-0" />
      ) : (
        <RenderNoteIcon filePath={item.action.path} size="sm" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <Text
            slot="label"
            className="min-w-0 flex-1 truncate text-sm leading-5"
          >
            {item.label}
          </Text>
          {item.description && (
            <Text
              slot="description"
              className="max-w-[45%] truncate text-xs text-zinc-500 dark:text-zinc-400 group-data-focused:text-white/85 dark:group-data-focused:text-white/85"
            >
              {item.description}
            </Text>
          )}
          {item.shortcut && (
            <Keyboard className="shrink-0 font-sans text-xs text-zinc-500 dark:text-zinc-400 group-data-focused:text-white/85 dark:group-data-focused:text-white/85">
              {item.shortcut}
            </Keyboard>
          )}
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
