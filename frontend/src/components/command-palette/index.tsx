import { PaletteBody } from './palette-body';
import { useEffect, useRef } from 'react';
import { useAtom, useAtomValue, useStore } from 'jotai';
import { Dialog as AriaDialog } from 'react-aria-components/Dialog';
import { Modal, ModalOverlay } from 'react-aria-components/Modal';
import {
  backendQueryAtom,
  commandPaletteInputAtom,
  contextMenuDataAtom,
  dialogDataAtom,
} from '@/atoms';
import { useCurrentWindowWailsEvent } from '@hooks/events';
import { QUICK_OPEN, COMMAND_PALETTE_OPEN } from '@bindings/util/event-names';

const COMMAND_PREFIX = '> ';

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
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
      className="fixed inset-0 z-60 bg-black/40 flex items-start justify-center pt-[min(15vh,8rem)] px-4"
    >
      <Modal className="w-[min(40rem,90vw)] outline-none">
        <AriaDialog
          aria-label={mode === 'files' ? 'Quick Open' : 'Command Palette'}
          className="rounded-xl border border-zinc-300 bg-zinc-50 shadow-2xl outline-none dark:border-zinc-700 dark:bg-zinc-800"
        >
          <div
            onKeyDownCapture={(event) => {
              if (event.key === 'Backspace' || event.key === 'Delete') {
                // Keep editing keys out of Autocomplete's synthetic menu events.
                event.stopPropagation();
                if (
                  !(
                    event.target instanceof HTMLInputElement ||
                    event.target instanceof HTMLTextAreaElement
                  )
                ) {
                  event.preventDefault();
                }
              }
              // Portaled child overlays (e.g. search help) bubble here via React; let them dismiss first.
              if (
                event.key === 'Escape' &&
                !event.nativeEvent.isComposing &&
                event.currentTarget.contains(event.target as Node)
              ) {
                event.preventDefault();
                event.stopPropagation();
                dismiss();
              }
            }}
          >
            <PaletteBody
              mode={mode}
              inputValue={inputValue}
              query={query}
              onInputChange={setInputValue}
              openFileSearch={openFileSearch}
              closeAndRun={closeAndRun}
            />
          </div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
