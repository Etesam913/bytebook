import { useEffect, useState, type RefObject } from 'react';
import type { LexicalEditor } from 'lexical';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Key } from 'react-aria-components';
import { Button } from 'react-aria-components/Button';
import { MenuTrigger } from 'react-aria-components/Menu';
import { toast } from 'sonner';
import { MotionIconButton } from '@components/buttons';
import { Check3 } from '@/icons/check-3';
import { Duplicate2 } from '@/icons/duplicate-2';
import { Maximize } from '@/icons/maximize';
import { Minimize } from '@/icons/minimize';
import { HorizontalDots } from '@/icons/horizontal-dots';
import { AppMenu, AppMenuItem, AppMenuPopover } from '@components/menu';
import { Tooltip } from '@components/tooltip';
import type { CodeMirrorRef } from './types';
import { Trash } from '@/icons/trash';
import { removeDecoratorNode } from '@utils/commands';
import { cn } from '@utils/string-formatting';
import { UNSAFE_PortalProvider } from '@react-aria/overlays';

const COPY_CONFIRMATION_MS = 1500;

export function CodeActions({
  nodeKey,
  lexicalEditor,
  codeMirrorInstance,
  isExpanded,
  expandCodeBlock,
  collapseCodeBlock,
  dialogRef,
  isSelected,
}: {
  nodeKey: string;
  lexicalEditor: LexicalEditor;
  codeMirrorInstance: CodeMirrorRef;
  isExpanded: boolean;
  expandCodeBlock: () => void;
  collapseCodeBlock: () => void;
  dialogRef: RefObject<HTMLDialogElement | null>;
  isSelected: boolean;
}) {
  const [copyConfirmation, setCopyConfirmation] = useState(0);
  const showCopied = copyConfirmation > 0;
  const reduceMotion = useReducedMotion();
  const tooltipRoot = isExpanded ? dialogRef : undefined;

  useEffect(() => {
    if (!copyConfirmation) return;

    const timeout = setTimeout(
      () => setCopyConfirmation(0),
      COPY_CONFIRMATION_MS
    );
    return () => clearTimeout(timeout);
  }, [copyConfirmation]);

  const items = [
    {
      id: 'copy-code',
      textValue: 'Copy Code',
      label: (
        <span className="flex items-center gap-1.5 will-change-transform">
          <Duplicate2 height="1.125rem" width="1.125rem" /> Copy Code
        </span>
      ),
    },
    {
      id: 'delete',
      textValue: 'Delete',
      label: (
        <span className="flex items-center gap-1.5 will-change-transform">
          <Trash height="1.125rem" width="1.125rem" /> Delete
        </span>
      ),
    },
  ];

  async function copyCode() {
    if (!codeMirrorInstance?.view) return;
    const editorContent = codeMirrorInstance.view.state.doc.toString();
    if (!editorContent) return;

    try {
      await navigator.clipboard.writeText(editorContent);
      setCopyConfirmation((confirmation) => confirmation + 1);
    } catch {
      toast.error('Could not copy code.');
    }
  }

  function handleAction(key: Key) {
    switch (key) {
      case 'copy-code': {
        void copyCode();
        break;
      }
      case 'delete': {
        lexicalEditor.update(() => {
          removeDecoratorNode(nodeKey);
        });
        break;
      }
    }
  }

  const menuPopover = (
    <AppMenuPopover
      className="w-32 [font-family:var(--app-font-family)]"
      placement="bottom end"
    >
      <AppMenu onAction={handleAction}>
        {items.map((item) => (
          <AppMenuItem key={item.id} id={item.id} textValue={item.textValue}>
            {item.label}
          </AppMenuItem>
        ))}
      </AppMenu>
    </AppMenuPopover>
  );

  return (
    <div
      data-drag-ghost-exclude
      className={cn(
        'absolute flex gap-1 z-10 p-1 border border-zinc-200 dark:border-zinc-600 rounded-md shadow-lg bg-white dark:bg-zinc-750',
        isExpanded ? 'top-2 right-2' : '-top-5 right-1.5',
        'group-hover:opacity-100 focus-within:opacity-100 has-aria-expanded:opacity-100 transition-opacity motion-reduce:transition-none',
        isSelected || showCopied ? 'opacity-100' : 'opacity-0'
      )}
    >
      <Tooltip
        content={isExpanded ? 'Minimize' : 'Maximize'}
        placement={isExpanded ? 'bottom' : 'top'}
        root={tooltipRoot}
        className="[font-family:var(--app-font-family)]"
      >
        <MotionIconButton
          aria-label={isExpanded ? 'Minimize' : 'Maximize'}
          onPress={isExpanded ? collapseCodeBlock : expandCodeBlock}
        >
          {isExpanded ? (
            <Minimize
              className="will-change-transform"
              height="1.125rem"
              width="1.125rem"
            />
          ) : (
            <Maximize
              className="will-change-transform"
              height="1.125rem"
              width="1.125rem"
            />
          )}
        </MotionIconButton>
      </Tooltip>
      <MenuTrigger>
        <Tooltip
          content="More actions"
          placement={isExpanded ? 'bottom' : 'top'}
          root={tooltipRoot}
          className="[font-family:var(--app-font-family)]"
        >
          <Button
            aria-label="More actions"
            className={({ isHovered, isPressed }) =>
              cn(
                'bg-transparent border-0 focus-visible:bg-zinc-100 dark:focus-visible:bg-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 aria-expanded:bg-zinc-100 dark:aria-expanded:bg-zinc-700 rounded-md h-auto p-1.5 disabled:opacity-30 will-change-transform outline-hidden focus-visible:ring-2 focus-visible:ring-(--accent-color) transition-transform',
                isHovered && 'scale-105',
                isPressed && 'scale-[0.975]'
              )
            }
          >
            <span aria-hidden="true" className="relative block size-4.5">
              <AnimatePresence initial={false}>
                <motion.span
                  key={showCopied ? 'copied' : 'actions'}
                  className="absolute inset-0"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.15 }}
                >
                  {showCopied ? (
                    <Check3
                      key={copyConfirmation}
                      height="1.125rem"
                      width="1.125rem"
                      strokeWidth={2}
                      animateDrawing={!reduceMotion}
                    />
                  ) : (
                    <HorizontalDots height="1.125rem" width="1.125rem" />
                  )}
                </motion.span>
              </AnimatePresence>
            </span>
          </Button>
        </Tooltip>
        {isExpanded ? (
          <UNSAFE_PortalProvider
            getContainer={() => dialogRef.current ?? document.body}
          >
            {menuPopover}
          </UNSAFE_PortalProvider>
        ) : (
          menuPopover
        )}
      </MenuTrigger>
      {/* Keep the live region accessible while the menu is dismissing. */}
      <span role="status" data-live-announcer="true" className="sr-only">
        {showCopied && <span key={copyConfirmation}>Code copied.</span>}
      </span>
    </div>
  );
}
