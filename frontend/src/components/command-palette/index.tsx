import { lazy, Suspense, useEffect, useRef } from 'react';
import { useAtom, useAtomValue, useStore } from 'jotai';
import {
  backendQueryAtom,
  commandPaletteInputAtom,
  contextMenuDataAtom,
  dialogDataAtom,
} from '@/atoms';
import { useCurrentWindowWailsEvent } from '@hooks/events';
import { QUICK_OPEN, COMMAND_PALETTE_OPEN } from '@bindings/util/event-names';

const COMMAND_PREFIX = '> ';

const PaletteModal = lazy(() =>
  import('./palette-modal').then((module) => ({
    default: module.PaletteModal,
  }))
);

export function CommandPalette() {
  const [inputValue, setInputValue] = useAtom(commandPaletteInputAtom);

  function dismiss() {
    setInputValue(null);
  }
  const dialog = useAtomValue(dialogDataAtom);
  const backend = useAtomValue(backendQueryAtom);
  const store = useStore();
  const pendingAction = useRef<(() => void) | null>(null);
  const blocked = dialog.isOpen || backend.isLoading;
  const isOpen = inputValue !== null;

  function togglePalette(initialInput: string) {
    if (
      store.get(dialogDataAtom).isOpen ||
      store.get(backendQueryAtom).isLoading
    )
      return;
    store.set(contextMenuDataAtom, (previous) => ({
      ...previous,
      isShowing: false,
    }));
    setInputValue((current) => (current === null ? initialInput : null));
  }

  useCurrentWindowWailsEvent(QUICK_OPEN, () => {
    togglePalette('');
  });
  useCurrentWindowWailsEvent(COMMAND_PALETTE_OPEN, () => {
    togglePalette(COMMAND_PREFIX);
  });

  useEffect(() => {
    if (blocked) setInputValue(null);
  }, [blocked, setInputValue]);

  useEffect(() => {
    if (isOpen || !pendingAction.current) return;
    const action = pendingAction.current;
    pendingAction.current = null;
    // Let the closing focus scope restore focus before the next surface takes it.
    const frame = requestAnimationFrame(action);
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  function closeAndRun(action: () => void) {
    pendingAction.current = action;
    dismiss();
  }

  function openFileSearch(query: string) {
    // Leading whitespace keeps a literal command prefix in file search mode.
    setInputValue(query.startsWith(COMMAND_PREFIX) ? ` ${query}` : query);
  }

  if (inputValue === null || blocked) return null;
  const mode = inputValue.startsWith(COMMAND_PREFIX) ? 'commands' : 'files';
  const query =
    mode === 'commands' ? inputValue.slice(COMMAND_PREFIX.length) : inputValue;

  return (
    <Suspense fallback={null}>
      <PaletteModal
        mode={mode}
        inputValue={inputValue}
        query={query}
        onInputChange={setInputValue}
        openFileSearch={openFileSearch}
        closeAndRun={closeAndRun}
        dismiss={dismiss}
      />
    </Suspense>
  );
}
