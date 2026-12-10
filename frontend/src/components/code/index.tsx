import { lazy, Suspense, useRef, useState } from 'react';
import { Dialog as AriaDialog } from 'react-aria-components/Dialog';
import type { EditorView } from '@codemirror/view';
import type { CodeMirrorViewState } from './types';
import { Loader } from '@/icons/loader';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalNodeSelection } from '@lexical/react/useLexicalNodeSelection';
import { cn } from '@utils/string-formatting';
import { Languages } from '@/types';
import { AnimatePresence } from 'motion/react';
import { AppMotionProvider } from '@components/motion-provider';
import { CodeActions } from './code-actions';
import { languageDisplayConfig } from './language-config';
import { useNodeInNodeSelection } from '@hooks/lexical';
import { AppModal } from '@components/modal';
import { SelectionHighlight } from '@components/selection-highlight';
import { Tooltip } from '@components/tooltip';

const CodeMirrorEditor = lazy(() =>
  import('./codemirror-editor').then((module) => ({
    default: module.CodeMirrorEditor,
  }))
);

export function Code({
  code,
  setCode,
  language,
  nodeKey,
  isCreatedNow,
}: {
  code: string;
  setCode: (code: string) => void;
  language: Languages;
  nodeKey: string;
  isCreatedNow: boolean;
}) {
  const activeViewRef = useRef<EditorView | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [lexicalEditor] = useLexicalComposerContext();
  const [isSelected] = useLexicalNodeSelection(nodeKey);
  const isInNodeSelection = useNodeInNodeSelection(lexicalEditor, nodeKey);
  const pendingCodeMirrorViewStateRef = useRef<CodeMirrorViewState | null>(
    null
  );

  function changeExpanded(next: boolean) {
    const selection = activeViewRef.current?.state.selection;
    if (selection) {
      pendingCodeMirrorViewStateRef.current = {
        ranges: selection.ranges.map(({ anchor, head }) => ({ anchor, head })),
        mainIndex: selection.mainIndex,
      };
    }
    setIsExpanded(next);
  }

  const languageDisplay = languageDisplayConfig[language];

  function renderCodeFrame(expanded: boolean) {
    return (
      <div
        data-interactable="true"
        data-node-key={nodeKey}
        className={cn(
          'relative w-full rounded-md border-2 cm-background border-zinc-150 dark:border-zinc-750',
          expanded && 'flex h-full',
          isSelected && 'cm-background-selected border-(--accent-color)!'
        )}
      >
        <Suspense
          fallback={
            <div
              role="status"
              aria-label="Loading code editor…"
              className="w-full"
            >
              <Loader
                className="mx-auto my-3"
                height="1.125rem"
                width="1.125rem"
              />
            </div>
          }
        >
          <div
            className={cn(
              'relative',
              expanded && 'flex min-h-0 min-w-0 flex-1 flex-col'
            )}
          >
            <CodeActions
              nodeKey={nodeKey}
              lexicalEditor={lexicalEditor}
              activeViewRef={activeViewRef}
              isExpanded={expanded}
              onExpandedChange={changeExpanded}
              isSelected={isSelected}
            />
            <CodeMirrorEditor
              nodeKey={nodeKey}
              language={language}
              code={code}
              setCode={setCode}
              lexicalEditor={lexicalEditor}
              activeViewRef={activeViewRef}
              isExpanded={expanded}
              isCreatedNow={isCreatedNow}
              isInNodeSelection={isInNodeSelection}
              pendingCodeMirrorViewStateRef={pendingCodeMirrorViewStateRef}
            />
          </div>
          <div
            className={cn(
              'flex w-12 flex-col justify-between text-zinc-400',
              expanded
                ? 'shrink-0 items-center border-l border-l-zinc-200 pt-5 pb-3 dark:border-l-zinc-700'
                : 'absolute inset-y-1 right-1 translate-x-16 space-y-1'
            )}
          >
            <Tooltip content={languageDisplay.label}>
              <span
                className="w-fit"
                role="img"
                data-code-language-icon
                aria-label={languageDisplay.label}
              >
                {languageDisplay.icon}
              </span>
            </Tooltip>
          </div>
        </Suspense>
      </div>
    );
  }

  return (
    <AppMotionProvider>
      <div className="group flex gap-2 items-center relative">
        <AppModal
          isOpen={isExpanded}
          isDismissable
          onOpenChange={changeExpanded}
        >
          <AriaDialog
            data-drag-ghost-exclude
            aria-label={`${languageDisplay.label} code block`}
            className="outline-none h-[calc(100vh-5rem)] w-[calc(100vw-5rem)]"
          >
            {renderCodeFrame(true)}
          </AriaDialog>
        </AppModal>
        <AnimatePresence>
          {isSelected && !isInNodeSelection && <SelectionHighlight />}
        </AnimatePresence>
        {!isExpanded && renderCodeFrame(false)}
      </div>
    </AppMotionProvider>
  );
}
