import { AnimatePresence, motion } from 'motion/react';
import { useAtom, useSetAtom, useStore } from 'jotai';
import { useRef } from 'react';
import useMeasure from 'react-use-measure';
import { Dialog as AriaDialog, Heading } from 'react-aria-components/Dialog';
import { Form } from 'react-aria-components/Form';
import { easingFunctions, getDefaultButtonVariants } from '@/animations';
import { dialogDataAtom, sidebarSelectionAtom } from '@/atoms';
import { XMark } from '@/icons/circle-xmark';
import { cn } from '@utils/string-formatting';
import { MotionIconButton } from '@components/buttons';
import { AppModal } from '@components/modal';

/**
 * Animated error text that expands/collapses with its measured height.
 */
export function DialogErrorText({
  errorText,
  className,
}: {
  errorText: string;
  className?: string;
}) {
  const [elementRef, bounds] = useMeasure();

  return (
    <AnimatePresence>
      {errorText.length > 0 && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{
            height: bounds.height,
            opacity: 1,
            transition: { type: 'spring' },
          }}
          exit={{
            height: 0,
            opacity: 0,
            transition: { ease: easingFunctions['ease-out-cubic'] },
          }}
          className={cn('text-red-500 text-[0.85rem] text-left', className)}
        >
          <p role="alert" ref={elementRef} className="pt-2">
            {errorText}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Dialog() {
  const [dialogData, setDialogData] = useAtom(dialogDataAtom);
  const store = useStore();
  const setSidebarSelection = useSetAtom(sidebarSelectionAtom);
  const formRef = useRef<HTMLFormElement>(null);

  function getOpenDialog() {
    const current = store.get(dialogDataAtom);
    return current.isOpen && current.openId === dialogData.openId
      ? current
      : null;
  }

  const closeDialog = () => {
    const current = getOpenDialog();
    if (!current) return;
    // Keep the title and children so the dialog isn't empty during its exit animation.
    setDialogData({
      ...current,
      isOpen: false,
      isPending: false,
      errorText: '',
    });
    current.onClose?.();
    setSidebarSelection((prev) => ({ ...prev, selections: new Set() }));
  };

  const submitForm = async (formData: FormData) => {
    const current = getOpenDialog();
    if (!current?.onSubmit || current.isPending) return;

    setDialogData({ ...current, isPending: true, errorText: '' });
    const setErrorText = (errorText: string) => {
      const active = getOpenDialog();
      if (active) setDialogData({ ...active, errorText });
    };

    try {
      const result = await current.onSubmit(formData, setErrorText);
      if (result) closeDialog();
    } catch (error) {
      setErrorText(
        error instanceof Error ? error.message : 'An unknown error occurred'
      );
    } finally {
      const active = getOpenDialog();
      if (active) setDialogData({ ...active, isPending: false });
    }
  };

  return (
    <AppModal
      isDismissable
      isOpen={dialogData.isOpen}
      onOpenChange={(open) => {
        if (!open) closeDialog();
      }}
    >
      <AriaDialog className="outline-none">
        <div
          onKeyDown={(e) => {
            if (e.metaKey && e.key === 'Enter') {
              formRef.current?.requestSubmit();
            }
          }}
        >
          <Form
            key={dialogData.openId}
            ref={formRef}
            // onSubmit, not action: React resets the form after an action, wiping fields on a failed submit.
            onSubmit={(e) => {
              e.preventDefault();
              void submitForm(new FormData(e.currentTarget));
            }}
            className={cn(
              'bg-zinc-50 dark:bg-zinc-800 py-3 w-[min(368px,90vw)] rounded-xl shadow-2xl border-[1.25px] border-zinc-300 dark:border-zinc-700 max-h-11/12 flex flex-col relative',
              dialogData.dialogClassName
            )}
          >
            <Heading
              level={2}
              slot="title"
              className="px-5 text-xl pb-2 border-b-2 border-zinc-150 dark:border-zinc-750"
            >
              {dialogData.title}
            </Heading>

            <div className="py-2 px-5 overflow-x-hidden flex flex-col gap-5 flex-1 min-h-0">
              {dialogData.children?.(
                dialogData.errorText,
                dialogData.isPending
              )}
            </div>

            <MotionIconButton
              {...getDefaultButtonVariants()}
              onPress={closeDialog}
              className="absolute top-2 right-2"
              type="button"
              aria-label="Close dialog"
            >
              <XMark />
            </MotionIconButton>
          </Form>
        </div>
      </AriaDialog>
    </AppModal>
  );
}
