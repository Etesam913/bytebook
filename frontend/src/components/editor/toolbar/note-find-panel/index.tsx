import { Dispatch, SetStateAction, useRef } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { AppMotionProvider } from '@components/motion-provider';
import { easingFunctions } from '@/animations';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { XMark } from '@/icons/circle-xmark';
import { Magnifier } from '@/icons/magnifier';
import { NavigationControls } from './navigation-controls';
import { AppIconButton } from '@components/buttons';
import { AppTextField } from '@components/input/text-field';
import { Tooltip } from '@components/tooltip';
import { useInteractOutside } from 'react-aria/useInteractOutside';
import { useFindPanelSearch } from './hooks/find-panel';
import { clearFindHighlight } from './utils/highlight';

export function NoteFindPanel({
  isSearchOpen,
  setIsSearchOpen,
}: {
  isSearchOpen: boolean;
  setIsSearchOpen: Dispatch<SetStateAction<boolean>>;
}) {
  const [editor] = useLexicalComposerContext();
  const panelRef = useRef<HTMLDivElement>(null);

  // Initialize search functionality
  const {
    searchTerm,
    handleSearch,
    matchData,
    currentMatchIndex,
    handleExitComplete,
    navigateToNextMatch,
    navigateToPreviousMatch,
  } = useFindPanelSearch({ editor, isSearchOpen });

  // Clear highlights when clicking outside
  useInteractOutside({
    ref: panelRef,
    isDisabled: !isSearchOpen,
    onInteractOutside: () => {
      clearFindHighlight(editor);
    },
  });

  return (
    <AppMotionProvider>
      <AnimatePresence onExitComplete={handleExitComplete}>
        {isSearchOpen && (
          <m.div
            ref={panelRef}
            role="search"
            aria-label="Find in note"
            // On the container so Escape also works from the nav and close buttons.
            onKeyDown={(e) => {
              if (e.key !== 'Escape') return;
              e.preventDefault();
              e.stopPropagation();
              setIsSearchOpen(false);
            }}
            className="absolute top-16 right-6 z-50 w-96 flex items-center shadow-md bg-zinc-100 dark:bg-zinc-700 py-0.5 px-2 rounded-md border-2 border-zinc-300 dark:border-zinc-600 focus-within:border-(--accent-color)! gap-2"
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ ease: easingFunctions['ease-out-circ'] }}
          >
            <Magnifier
              width="1rem"
              height="1rem"
              className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            />

            <AppTextField
              className="flex-1"
              aria-label="Search in note"
              placeholder="Search in note..."
              value={searchTerm}
              inputClassName="text-sm dark:text-zinc-100 bg-transparent outline-none rounded-sm border-none px-0.5 !border-0"
              autoFocus
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={handleSearch}
              id="note-find-input"
              inputAttrs={{
                onFocus: (e) => e.target.select(),
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') {
                  e.continuePropagation();
                  return;
                }
                e.preventDefault();
                if (e.shiftKey) {
                  navigateToPreviousMatch();
                } else {
                  navigateToNextMatch();
                }
              }}
            />

            <NavigationControls
              totalMatches={matchData.length}
              currentMatchIndex={
                currentMatchIndex >= 0 ? currentMatchIndex + 1 : 0
              }
              onPreviousMatch={navigateToPreviousMatch}
              onNextMatch={navigateToNextMatch}
            />

            <Tooltip content="Close" shortcut="Escape" delay={{ open: 50 }}>
              <AppIconButton
                onPress={() => setIsSearchOpen(false)}
                className="p-0.5 rounded text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-600"
                aria-label="Close search"
              >
                <XMark width="1.125rem" height="1.125rem" />
              </AppIconButton>
            </Tooltip>
          </m.div>
        )}
      </AnimatePresence>
    </AppMotionProvider>
  );
}
