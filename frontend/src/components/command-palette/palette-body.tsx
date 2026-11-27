import { lazy, Suspense } from 'react';
import { Autocomplete } from 'react-aria-components/Autocomplete';
import {
  SEARCH_HELP_SECTIONS,
  SearchHelpPopover,
} from '@components/search-help';
import { AppSearchField } from '@components/input';
import { Loader } from '@/icons/loader';

const PaletteResults = lazy(() =>
  import('./palette-results').then((module) => ({
    default: module.PaletteResults,
  }))
);

export function PaletteBody({
  mode,
  inputValue,
  query,
  onInputChange,
  openFileSearch,
  closeAndRun,
}: {
  mode: 'files' | 'commands';
  inputValue: string;
  query: string;
  onInputChange: (value: string) => void;
  openFileSearch: (query: string) => void;
  closeAndRun: (action: () => void) => void;
}) {
  return (
    <div
      onKeyDownCapture={(event) => {
        if (
          !event.metaKey ||
          event.nativeEvent.isComposing ||
          (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')
        )
          return;

        // Map Cmd+Up/Down to Home/End so Autocomplete moves the highlight to
        // the first/last result and scrolls it into view. Stop the original
        // arrow event to prevent an additional one-row move.
        event.preventDefault();
        event.stopPropagation();
        event.target.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: event.key === 'ArrowUp' ? 'Home' : 'End',
            bubbles: true,
            cancelable: true,
          })
        );
      }}
    >
      <Autocomplete inputValue={inputValue} onInputChange={onInputChange}>
        <div className="p-2">
          <AppSearchField
            autoFocus
            aria-label={
              mode === 'files'
                ? 'Search notes and attachments'
                : 'Search commands'
            }
            placeholder={
              mode === 'files'
                ? 'Search notes…  f:filename, #tag, or a phrase'
                : 'Search commands'
            }
            maxLength={512}
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            suffix={
              mode === 'files' && (
                <SearchHelpPopover
                  sections={SEARCH_HELP_SECTIONS}
                  ariaLabel="Search syntax help"
                  placement="bottom"
                />
              )
            }
          />
        </div>
        <Suspense
          fallback={
            <p role="status" className="flex justify-center px-2 pt-1 pb-3">
              <Loader />
              <span className="sr-only">Loading results</span>
            </p>
          }
        >
          <PaletteResults
            query={query}
            mode={mode}
            openFileSearch={openFileSearch}
            closeAndRun={closeAndRun}
          />
        </Suspense>
      </Autocomplete>
    </div>
  );
}
