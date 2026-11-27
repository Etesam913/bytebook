import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { CodeMirrorRef, CodeMirrorViewState } from './types';
import { Loader } from '@/icons/loader';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalNodeSelection } from '@lexical/react/useLexicalNodeSelection';
import { cn } from '@utils/string-formatting';
import { Languages } from '@/types';
import { AnimatePresence } from 'motion/react';
import { CodeActions } from './code-actions';
import { languageDisplayConfig } from './language-config';
import { useNodeInNodeSelection } from '@hooks/lexical';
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
  const [codeMirrorInstance, setCodeMirrorInstance] =
    useState<CodeMirrorRef>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [lexicalEditor] = useLexicalComposerContext();
  const [isSelected] = useLexicalNodeSelection(nodeKey);
  const isInNodeSelection = useNodeInNodeSelection(lexicalEditor, nodeKey);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pendingCodeMirrorViewStateRef = useRef<CodeMirrorViewState | null>(
    null
  );

  function captureCodeMirrorViewState() {
    const view = codeMirrorInstance?.view;
    if (!view) return;

    pendingCodeMirrorViewStateRef.current = {
      ranges: view.state.selection.ranges.map((range) => ({
        anchor: range.anchor,
        head: range.head,
      })),
      mainIndex: view.state.selection.mainIndex,
    };
  }

  function expandCodeBlock() {
    captureCodeMirrorViewState();
    setIsExpanded(true);
  }

  function collapseCodeBlock() {
    captureCodeMirrorViewState();
    setIsExpanded(false);
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isExpanded) {
      dialog.showModal();
    } else {
      dialog.close();
    }
  }, [isExpanded]);

  const codeActions = (
    <CodeActions
      nodeKey={nodeKey}
      lexicalEditor={lexicalEditor}
      codeMirrorInstance={codeMirrorInstance}
      isExpanded={isExpanded}
      expandCodeBlock={expandCodeBlock}
      collapseCodeBlock={collapseCodeBlock}
      dialogRef={dialogRef}
      isSelected={isSelected}
    />
  );
  const languageDisplay = languageDisplayConfig[language];

  const languageIcon = (
    <Tooltip
      content={languageDisplay.label}
      root={isExpanded ? dialogRef : null}
    >
      <span
        className="w-fit"
        role="img"
        data-code-language-icon
        aria-label={languageDisplay.label}
      >
        {languageDisplay.icon}
      </span>
    </Tooltip>
  );

  const codeEditor = (
    <div
      className={cn('relative', isExpanded && 'flex flex-1 flex-col min-h-0 ')}
    >
      <CodeMirrorEditor
        nodeKey={nodeKey}
        language={language}
        code={code}
        setCode={setCode}
        lexicalEditor={lexicalEditor}
        codeMirrorInstance={codeMirrorInstance}
        setCodeMirrorInstance={setCodeMirrorInstance}
        isExpanded={isExpanded}
        isCreatedNow={isCreatedNow}
        pendingCodeMirrorViewStateRef={pendingCodeMirrorViewStateRef}
      />
      {!isExpanded && (
        <div className="absolute inset-y-1 right-1 translate-x-16 space-y-1 text-zinc-400 w-12 flex flex-col justify-between">
          {languageIcon}
        </div>
      )}
    </div>
  );

  const suspenseFallback = (
    <div role="status" aria-label="Loading code editor…">
      <Loader className="mx-auto my-3" height="1.125rem" width="1.125rem" />
    </div>
  );

  const codeContent = (
    <Suspense fallback={suspenseFallback}>
      {codeActions}
      {codeEditor}
    </Suspense>
  );

  const expandedCodeContent = (
    <Suspense fallback={suspenseFallback}>
      <div className="flex min-h-0 flex-1">
        <div className="relative flex min-w-0 flex-1 flex-col">
          {codeActions}
          {codeEditor}
        </div>
        <div className="flex justify-between w-12 shrink-0 flex-col items-center border-l border-l-zinc-200 pt-5 pb-3 text-zinc-400 dark:border-l-zinc-700">
          <div>{languageIcon}</div>
        </div>
      </div>
    </Suspense>
  );

  return (
    <div className="group flex gap-2 items-center relative">
      <dialog
        ref={dialogRef}
        id="code-dialog"
        data-drag-ghost-exclude
        className="backdrop:bg-zinc-500/65 dark:backdrop:bg-zinc-800/70 p-0 bg-transparent m-auto h-[calc(100vh-5rem)] w-[calc(100vw-5rem)] max-h-none max-w-none"
        onClose={() => {
          if (isExpanded) {
            collapseCodeBlock();
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          collapseCodeBlock();
        }}
      >
        {isExpanded && (
          <div
            data-interactable="true"
            data-node-key={nodeKey}
            className={cn(
              'relative w-full h-full rounded-md border-2 cm-background border-zinc-150 dark:border-zinc-750 flex flex-col',
              isSelected && 'cm-background-selected border-(--accent-color)!'
            )}
          >
            {expandedCodeContent}
          </div>
        )}
      </dialog>
      <AnimatePresence>
        {isSelected && !isInNodeSelection && (
          <SelectionHighlight
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.15 } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          />
        )}
      </AnimatePresence>
      {!isExpanded && (
        <div
          data-interactable="true"
          data-node-key={nodeKey}
          className={cn(
            'relative w-full rounded-md border-2 cm-background border-zinc-150 dark:border-zinc-750',
            isSelected && 'cm-background-selected border-(--accent-color)!'
          )}
        >
          {codeContent}
        </div>
      )}
    </div>
  );
}
