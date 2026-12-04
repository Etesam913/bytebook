import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import {
  Annotation,
  Compartment,
  EditorSelection,
  EditorState,
  type Extension,
} from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { useDebouncedCallback } from '@hooks/debounce';
import type { CodeMirrorRef, CodeMirrorViewState } from '../types';
import { STATIC_CODEMIRROR_EXTENSIONS } from './use-codemirror-extensions';

const externalUpdate = Annotation.define<boolean>();

function resolvePendingSelection({
  pendingViewState,
  docLength,
}: {
  pendingViewState: CodeMirrorViewState | null;
  docLength: number;
}): EditorSelection | undefined {
  if (!pendingViewState) return undefined;
  // Wait for the unmounting editor's debounced flush before restoring into an empty doc.
  const expectsContent = pendingViewState.ranges.some(
    ({ anchor, head }) => anchor > 0 || head > 0
  );
  if (docLength === 0 && expectsContent) return undefined;

  const clampPosition = (position: number) =>
    Math.min(Math.max(position, 0), docLength);
  const ranges = pendingViewState.ranges.map(({ anchor, head }) =>
    EditorSelection.range(clampPosition(anchor), clampPosition(head))
  );
  return EditorSelection.create(
    ranges,
    Math.min(pendingViewState.mainIndex, ranges.length - 1)
  );
}

export function useCodeMirrorView({
  code,
  setCode,
  dynamicExtensions,
  isCreatedNow,
  isInNodeSelection,
  codeMirrorInstance,
  setCodeMirrorInstance,
  pendingCodeMirrorViewStateRef,
}: {
  code: string;
  setCode: (code: string) => void;
  dynamicExtensions: Extension[];
  isCreatedNow: boolean;
  isInNodeSelection: boolean;
  codeMirrorInstance: CodeMirrorRef;
  setCodeMirrorInstance: Dispatch<SetStateAction<CodeMirrorRef>>;
  pendingCodeMirrorViewStateRef: RefObject<CodeMirrorViewState | null>;
}) {
  const debouncedSetCode = useDebouncedCallback(setCode, 300);
  // Keep the last keystrokes if the block unmounts mid-debounce (e.g. navigation).
  useEffect(() => {
    return () => debouncedSetCode.flush();
  }, [debouncedSetCode]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [dynamicCompartment] = useState(() => new Compartment());
  const onChangeRef = useRef(debouncedSetCode);
  const initialCodeRef = useRef(code);
  const initialDynamicExtensionsRef = useRef(dynamicExtensions);
  const isCreatedNowRef = useRef(isCreatedNow);

  // Keep the update listener calling the latest debounced save callback without recreating the view.
  useEffect(() => {
    onChangeRef.current = debouncedSetCode;
  }, [debouncedSetCode]);

  // Mount and tear down the CodeMirror EditorView, restoring any pending selection across expand/collapse.
  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const initialDoc = initialCodeRef.current;
    const pendingViewState = pendingCodeMirrorViewStateRef.current;
    const initialSelection = resolvePendingSelection({
      pendingViewState,
      docLength: initialDoc.length,
    });

    const state = EditorState.create({
      doc: initialDoc,
      ...(initialSelection ? { selection: initialSelection } : {}),
      extensions: [
        STATIC_CODEMIRROR_EXTENSIONS,
        EditorView.updateListener.of((update) => {
          if (
            update.docChanged &&
            !update.transactions.some((tr) => tr.annotation(externalUpdate))
          ) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
        dynamicCompartment.of(initialDynamicExtensionsRef.current),
      ],
    });

    const view = new EditorView({ state, parent });
    viewRef.current = view;
    const instance: CodeMirrorRef = { view };
    setCodeMirrorInstance(instance);

    let clearPendingFrame: number | null = null;
    if (initialSelection && pendingViewState) {
      // Defer clearing so StrictMode's remount can restore the same selection.
      clearPendingFrame = requestAnimationFrame(() => {
        if (pendingCodeMirrorViewStateRef.current === pendingViewState) {
          pendingCodeMirrorViewStateRef.current = null;
        }
      });
    }

    if (isCreatedNowRef.current && !initialSelection) {
      view.focus();
    }

    return () => {
      if (clearPendingFrame !== null) {
        cancelAnimationFrame(clearPendingFrame);
      }
      view.destroy();
      viewRef.current = null;
      setCodeMirrorInstance(null);
    };
  }, [
    dynamicCompartment,
    pendingCodeMirrorViewStateRef,
    setCodeMirrorInstance,
  ]);

  // Reconfigure dynamic extensions (theme, language, settings, keymaps) in place without remounting.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: dynamicCompartment.reconfigure(dynamicExtensions),
    });
  }, [dynamicCompartment, dynamicExtensions]);

  // Sync external code prop changes into CodeMirror without re-triggering onChange.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentValue = view.state.doc.toString();
    if (code !== currentValue) {
      const restoredSelection = resolvePendingSelection({
        pendingViewState: pendingCodeMirrorViewStateRef.current,
        docLength: code.length,
      });
      view.dispatch({
        changes: { from: 0, to: currentValue.length, insert: code },
        ...(restoredSelection ? { selection: restoredSelection } : {}),
        annotations: externalUpdate.of(true),
      });
      if (restoredSelection) {
        pendingCodeMirrorViewStateRef.current = null;
      }
    }
  }, [code, pendingCodeMirrorViewStateRef]);

  // Focus CodeMirror whenever its parent Lexical code node becomes selected.
  useEffect(() => {
    if (codeMirrorInstance?.view && isInNodeSelection) {
      codeMirrorInstance.view.focus();
    }
  }, [codeMirrorInstance, isInNodeSelection]);

  return { containerRef };
}
