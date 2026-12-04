import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  LexicalTypeaheadMenuPlugin,
  useBasicTypeaheadTriggerMatch,
} from '@lexical/react/LexicalTypeaheadMenuPlugin';
import { useAtomValue } from 'jotai/react';
import {
  $createTextNode,
  $insertNodes,
  COMMAND_PRIORITY_NORMAL,
  LexicalEditor,
} from 'lexical';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { mostRecentItemsAtom } from '@/atoms';
import { WAILS_URL } from '@utils/general';
import {
  createTypeaheadSelectHandler,
  TypeaheadOption,
  FilePickerMenuItem,
  useReevaluateTypeaheadOnMount,
} from '@components/editor/plugins/typeahead-option';
import type { FilePath } from '@utils/path';
import { $createLinkNode } from '@lexical/link';
import { INSERT_FILES_COMMAND } from './file';
import { RenderNoteIcon } from '@/icons/render-note-icon';
import {
  getRecentPickerFiles,
  excludeCurrentFile,
} from '@utils/file-picker-results';
import { useAllPaths } from '@hooks/all-paths';
import { useFileSearchQuery, type FileSearchResult } from '@hooks/search';
import { useFilePathFromRoute } from '@hooks/routes';

type FilePickerOption = {
  filePath: FilePath;
  searchResult: FileSearchResult | null;
  dropdownOption: TypeaheadOption;
};

/**
 * The file picker that shows up when @ is typed in the lexical editor
 */
export function FilePickerMenuPlugin() {
  const [editor] = useLexicalComposerContext();
  useReevaluateTypeaheadOnMount(editor);
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const checkForTriggerMatch = useBasicTypeaheadTriggerMatch('@', {
    minLength: 0,
    allowWhitespace: true,
    // Allow punctuation in note names (e.g. "ete!sam", "my_note").
    punctuation: '',
  });

  const mostRecentItems = useAtomValue(mostRecentItemsAtom);
  const {
    data: searchPage,
    isSearching: isSearchLoading,
    isError,
    refetch,
  } = useFileSearchQuery({
    query: searchQuery ?? '',
    enabled: searchQuery !== null,
    keepPreviousResults: true,
    includeFolders: false,
  });

  const { data: allPaths } = useAllPaths();
  const currentFilePath = useFilePathFromRoute();

  const insertLink = (text: string, url: string) => {
    editor.update(() => {
      const linkNode = $createLinkNode(url);
      linkNode.append($createTextNode(text));
      $insertNodes([linkNode]);
    });
  };

  const options: FilePickerOption[] =
    !searchQuery?.trim() || (!searchPage && isSearchLoading)
      ? getRecentPickerFiles({
          recent: mostRecentItems,
          currentPath: currentFilePath?.fullPath,
          allPaths,
        }).map((filePath) =>
          buildFilePickerOption({
            filePath,
            searchResult: null,
            editor,
            insertLink,
          })
        )
      : excludeCurrentFile(
          searchPage?.results ?? [],
          currentFilePath?.fullPath
        ).map((result) =>
          buildFilePickerOption({
            filePath: result.filePath,
            searchResult: result,
            editor,
            insertLink,
          })
        );

  return (
    <LexicalTypeaheadMenuPlugin
      onQueryChange={setSearchQuery}
      commandPriority={COMMAND_PRIORITY_NORMAL}
      onSelectOption={createTypeaheadSelectHandler(editor)}
      triggerFn={checkForTriggerMatch}
      options={options.map((option) => option.dropdownOption)}
      menuRenderFn={(
        anchorElementRef,
        { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }
      ) => {
        if (!anchorElementRef.current) {
          return null;
        }

        const isEmpty = options.length === 0 && !isSearchLoading && !isError;
        const showEmptyState = isEmpty && !!searchQuery?.trim();

        if (options.length === 0 && !showEmptyState && !isError) {
          return null;
        }

        return createPortal(
          <div className="flex overflow-y-auto overflow-x-hidden text-nowrap flex-col max-h-80 gap-0.5 w-80 p-1 shadow-xl rounded-md border border-zinc-300 bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-700 scroll-p-1 text-zinc-950 dark:text-zinc-100">
            {/* Status rows sit outside the listbox, which may only contain options */}
            {isError && (
              <div role="alert" className="px-2 py-1 text-sm">
                Could not search notes.{' '}
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => void refetch()}
                >
                  Retry
                </button>
              </div>
            )}
            <div
              role="status"
              aria-live="polite"
              className="px-2 py-1 text-sm text-zinc-500 dark:text-zinc-400 empty:hidden"
            >
              {showEmptyState && 'No results found...'}
            </div>
            {options.length > 0 && (
              <ul
                role="listbox"
                aria-label="Link a file"
                aria-busy={isSearchLoading}
                className="flex flex-col gap-0.5"
              >
                {options.map((option, i) => {
                  const firstHighlight =
                    option.searchResult?.type === 'note'
                      ? option.searchResult.highlights[0]
                      : undefined;
                  const highlightHtml =
                    firstHighlight && !firstHighlight.isCode
                      ? firstHighlight.content
                      : undefined;

                  return (
                    <FilePickerMenuItem
                      key={option.dropdownOption.key}
                      index={i}
                      isSelected={selectedIndex === i}
                      onClick={() =>
                        selectOptionAndCleanUp(option.dropdownOption)
                      }
                      onMouseEnter={() => setHighlightedIndex(i)}
                      option={option.dropdownOption}
                      filePath={option.filePath}
                      highlightHtml={highlightHtml}
                    />
                  );
                })}
              </ul>
            )}
          </div>,
          anchorElementRef.current
        );
      }}
    />
  );
}

function buildFilePickerOption({
  filePath,
  searchResult,
  editor,
  insertLink,
}: {
  filePath: FilePath;
  searchResult: FileSearchResult | null;
  editor: LexicalEditor;
  insertLink: (text: string, url: string) => void;
}): FilePickerOption {
  const { fullPath } = filePath;

  return {
    filePath,
    searchResult,
    dropdownOption: new TypeaheadOption(fullPath, {
      icon: <RenderNoteIcon filePath={filePath} size="sm" />,
      onSelect: () => {
        if (filePath.extension === 'md') {
          insertLink(fullPath, `${WAILS_URL}${filePath.encodedFileUrl}`);
        } else {
          editor.dispatchCommand(INSERT_FILES_COMMAND, [
            {
              src: `/notes/${fullPath}`,
              alt: fullPath,
            },
          ]);
        }
      },
    }),
  };
}
