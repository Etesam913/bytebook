import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  type WheelEvent,
} from 'react';
import { useAtomValue } from 'jotai/react';
import { useLexicalNodeSelection } from '@lexical/react/useLexicalNodeSelection';
import type { LexicalEditor } from 'lexical';
import { isDarkModeOnAtom } from '@/atoms';
import type { Languages } from '@/types';
import { useProjectSettingsQuery } from '@hooks/project-settings';
import { cn } from '@utils/string-formatting';
import type { CodeMirrorRef, CodeMirrorViewState } from './types';
import { useCodeMirrorDynamicExtensions } from './hooks/use-codemirror-extensions';
import { useCodeMirrorView } from './hooks/use-codemirror-view';

export function CodeMirrorEditor({
  nodeKey,
  language,
  code,
  setCode,
  lexicalEditor,
  codeMirrorInstance,
  setCodeMirrorInstance,
  isExpanded,
  isCreatedNow,
  isInNodeSelection,
  pendingCodeMirrorViewStateRef,
}: {
  nodeKey: string;
  language: Languages;
  code: string;
  setCode: (code: string) => void;
  lexicalEditor: LexicalEditor;
  codeMirrorInstance: CodeMirrorRef;
  setCodeMirrorInstance: Dispatch<SetStateAction<CodeMirrorRef>>;
  isExpanded: boolean;
  isCreatedNow: boolean;
  isInNodeSelection: boolean;
  pendingCodeMirrorViewStateRef: RefObject<CodeMirrorViewState | null>;
}) {
  const isDarkModeOn = useAtomValue(isDarkModeOnAtom);
  const {
    data: {
      code: {
        codeBlockVimMode,
        codeBlockLineWrapping,
        codeBlockShowLineNumbers,
      },
    },
  } = useProjectSettingsQuery();
  const [, setSelected, clearSelection] = useLexicalNodeSelection(nodeKey);

  const dynamicExtensions = useCodeMirrorDynamicExtensions({
    language,
    isDarkModeOn,
    isExpanded,
    isInNodeSelection,
    codeBlockShowLineNumbers,
    codeBlockLineWrapping,
    codeBlockVimMode,
    lexicalEditor,
    setSelected,
  });

  const { containerRef } = useCodeMirrorView({
    code,
    setCode,
    dynamicExtensions,
    isCreatedNow,
    isInNodeSelection,
    codeMirrorInstance,
    setCodeMirrorInstance,
    pendingCodeMirrorViewStateRef,
  });

  // Prevent outer scroll containers from hijacking wheel events while scrolling inside the code block.
  function handleEditorWheel(event: WheelEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const scroller = target.closest('.cm-scroller');
    if (!(scroller instanceof HTMLElement)) return;

    const canScrollUp = scroller.scrollTop > 0;
    const canScrollDown =
      scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight;
    const isScrollingWithinCode =
      (event.deltaY < 0 && canScrollUp) || (event.deltaY > 0 && canScrollDown);

    if (isScrollingWithinCode) {
      event.stopPropagation();
    }
  }

  return (
    <div
      onClick={() => {
        // Refocuses the editor when clicks happen outside of it but still inside the overall component.
        if (codeMirrorInstance?.view) {
          codeMirrorInstance.view.focus();
          setSelected(true);
        }
      }}
      className={cn(
        'flex-1 py-2',
        isExpanded ? 'flex min-h-0 flex-col overflow-hidden' : 'min-h-12'
      )}
      onWheelCapture={handleEditorWheel}
    >
      <div
        ref={containerRef}
        className={cn(
          'cm-theme cm-background',
          isExpanded ? 'cm-background-expanded' : 'cm-background-collapsed'
        )}
        onKeyDown={(e) => {
          // ArrowDown and ArrowUp are handled in the keybinding extension.
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
            setSelected(true);
          }
          e.stopPropagation();
        }}
        onClick={(e) => {
          clearSelection();
          setSelected(true);
          e.stopPropagation();
        }}
      />
    </div>
  );
}
