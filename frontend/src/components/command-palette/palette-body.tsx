import { lazy, Suspense, useRef, useState } from 'react';
import { Autocomplete } from 'react-aria-components/Autocomplete';
import { motion } from 'motion/react';
import { Tooltip } from '@components/tooltip';
import {
  SEARCH_HELP_SECTIONS,
  SearchHelpSections,
} from '@components/search-help';
import { CircleInfo } from '@/icons/circle-info';
import { easingFunctions } from '@/animations';
import { AppIconButton } from '@components/buttons';
import { AppSearchField } from '@components/input';

const PaletteResults = lazy(() =>
  import('./palette-results').then((module) => ({
    default: module.PaletteResults,
  }))
);

// Shared with CreateNote so the input slides beside the Back button.
export const PALETTE_INPUT_LAYOUT_ID = 'command-palette-input';
export const PALETTE_INPUT_TRANSITION = {
  layout: { duration: 0.2, ease: easingFunctions['ease-out-cubic'] },
};

export function PaletteBody({
  mode,
  onCreateNote,
  closeAndRun,
}: {
  mode: 'files' | 'commands';
  onCreateNote: () => void;
  closeAndRun: (action: () => void) => void;
}) {
  const [query, setQuery] = useState('');
  const helpRoot = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={helpRoot}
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
      <Autocomplete inputValue={query} onInputChange={setQuery}>
        {/* Clips the full-width input while it slides back from beside the Back button. */}
        <div className="overflow-hidden p-2">
          <motion.div
            layoutId={PALETTE_INPUT_LAYOUT_ID}
            layout="position"
            transition={PALETTE_INPUT_TRANSITION}
          >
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
              inputClassName="pr-8"
              suffix={
                mode === 'files' && (
                  <Tooltip
                    root={helpRoot}
                    placement="bottom"
                    content={
                      <SearchHelpSections sections={SEARCH_HELP_SECTIONS} />
                    }
                  >
                    <AppIconButton
                      slot={null}
                      aria-label="Search syntax help"
                      className="p-0.5 text-zinc-500 dark:text-zinc-400"
                    >
                      <CircleInfo width="0.875rem" height="0.875rem" />
                    </AppIconButton>
                  </Tooltip>
                )
              }
            />
          </motion.div>
        </div>
        <Suspense
          fallback={
            <p role="status" className="px-2 pb-2 text-sm">
              Loading results…
            </p>
          }
        >
          <PaletteResults
            query={query}
            mode={mode}
            onCreateNote={onCreateNote}
            closeAndRun={closeAndRun}
          />
        </Suspense>
      </Autocomplete>
    </div>
  );
}
