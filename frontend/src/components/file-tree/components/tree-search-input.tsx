import { useEffect, useRef } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import {
  fileSidebarOpenStateAtom,
  isFileMaximizedAtom,
  treeFilterFocusSignalAtom,
} from '@/atoms';
import { SearchHelpPopover } from '@components/search-help';
import { useCurrentWindowWailsEvent } from '@hooks/events';
import { FILE_TREE_FILTER_FOCUS } from '@bindings/util/event-names';
import { Xmark } from '@/icons/xmark';
import { cn } from '@utils/string-formatting';

export function TreeSearchInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const setIsFileMaximized = useSetAtom(isFileMaximizedAtom);
  const setOpenState = useSetAtom(fileSidebarOpenStateAtom);
  const focusSignal = useAtomValue(treeFilterFocusSignalAtom);
  const lastFocusSignalRef = useRef(focusSignal);

  const focusInput = () => {
    setIsFileMaximized(false);
    setOpenState((prev) => ({ ...prev, files: true }));
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  };

  useEffect(() => {
    // Reordering can replay effects in StrictMode without a new focus request.
    if (lastFocusSignalRef.current === focusSignal) return;
    lastFocusSignalRef.current = focusSignal;
    focusInput();
  }, [focusSignal]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === 'f'
      ) {
        event.preventDefault();
        focusInput();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useCurrentWindowWailsEvent(FILE_TREE_FILTER_FOCUS, () => {
    focusInput();
  });

  function clearInput() {
    onChange('');
    inputRef.current?.blur();
  }

  return (
    <div className="pl-2 pr-2 pb-1.5 w-full">
      <div className="flex flex-col relative">
        <input
          ref={inputRef}
          type="search"
          aria-label="Filter files"
          placeholder="Filter files (⌘⇧F)"
          maxLength={75}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              clearInput();
            }
          }}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className={cn(
            'bg-zinc-50 dark:bg-zinc-700 py-1 px-2 rounded-md border-2 border-zinc-150 dark:border-zinc-600 w-full outline-none focus:border-(--accent-color) [&::-webkit-search-cancel-button]:hidden',
            value.length > 0 ? 'pr-12' : 'pr-8'
          )}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
          {value.length > 0 && (
            <button
              type="button"
              aria-label="Clear"
              onClick={clearInput}
              className="grid size-5 place-items-center rounded text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 outline-none focus-visible:ring-2 focus-visible:ring-(--accent-color)"
            >
              <span aria-hidden="true" className="inline-flex">
                <Xmark width="0.875rem" height="0.875rem" />
              </span>
            </button>
          )}
          <SearchHelpPopover
            includeTypeSection={false}
            ariaLabel="Filter syntax help"
            placement="right"
          />
        </div>
      </div>
    </div>
  );
}
