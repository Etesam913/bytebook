import { Dialog as AriaDialog } from 'react-aria-components/Dialog';
import { Modal, ModalOverlay } from 'react-aria-components/Modal';
import { AppMotionProvider } from '@components/motion-provider';
import { PaletteBody } from './palette-body';

export function PaletteModal({
  mode,
  inputValue,
  query,
  onInputChange,
  openFileSearch,
  closeAndRun,
  dismiss,
}: {
  mode: 'files' | 'commands';
  inputValue: string;
  query: string;
  onInputChange: (value: string) => void;
  openFileSearch: (query: string) => void;
  closeAndRun: (action: () => void) => void;
  dismiss: () => void;
}) {
  return (
    <AppMotionProvider>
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
                onInputChange={onInputChange}
                openFileSearch={openFileSearch}
                closeAndRun={closeAndRun}
              />
            </div>
          </AriaDialog>
        </Modal>
      </ModalOverlay>
    </AppMotionProvider>
  );
}
