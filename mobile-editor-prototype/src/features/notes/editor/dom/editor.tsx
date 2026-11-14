'use dom';

import './editor.css';
import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useDOMImperativeHandle, type DOMProps } from 'expo/dom';
import { useEffect, useRef, type Ref } from 'react';
import type {
  EditorCommand,
  EditorRef,
  EditorSelectionState,
  EditorSnapshot,
} from '../editor-bridge';
import { editorConfig } from './editor-config';
import { EditorCommandPlugin } from './plugins/editor-command';
import { SelectionFormatToolbar } from './selection-format-toolbar';
import { TRANSFORMERS } from './transformers';

type SnapshotProps = {
  editorRef: Ref<EditorRef>;
  onSnapshot: (requestId: number, snapshot: EditorSnapshot) => Promise<void>;
};

function SnapshotPlugin({ editorRef, onSnapshot }: SnapshotProps) {
  const [editor] = useLexicalComposerContext();

  useDOMImperativeHandle(
    editorRef,
    () => ({
      requestSnapshot(requestId: unknown) {
        if (typeof requestId !== 'number') return;
        void onSnapshot(requestId, {
          body: JSON.stringify(editor.getEditorState().toJSON()),
        });
      },
    }),
    [editor, onSnapshot]
  );

  return null;
}

// Reports each note once; the bridged callback changes identity on every update.
function ReadyPlugin({
  session,
  onReady,
}: {
  session: number;
  onReady: (session: number) => Promise<void>;
}) {
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current) return;
    reported.current = true;
    void onReady(session);
  }, [onReady, session]);

  return null;
}

export default function Editor({
  ref,
  session,
  encodedBody,
  onSnapshot,
  onReady,
  command,
  onSelectionChange,
  nativeSelectionMenu,
}: {
  dom?: DOMProps;
  ref: Ref<EditorRef>;
  // Changes when another note is loaded into this long-lived editor.
  session: number;
  encodedBody: string | undefined;
  onSnapshot: SnapshotProps['onSnapshot'];
  onReady: (session: number) => Promise<void>;
  command: EditorCommand | null;
  onSelectionChange: (selection: EditorSelectionState) => Promise<void>;
  nativeSelectionMenu: boolean;
}) {
  return (
    <LexicalComposer
      // Remounting gives each note its own state and undo history.
      key={session}
      initialConfig={{
        ...editorConfig,
        editorState:
          encodedBody === undefined
            ? undefined
            : decodeURIComponent(encodedBody),
      }}
    >
      <ReadyPlugin session={session} onReady={onReady} />
      <SnapshotPlugin editorRef={ref} onSnapshot={onSnapshot} />
      <main className="w-full min-w-0 flex-1 min-h-screen bg-zinc-50 dark:bg-zinc-900 font-sans text-[#20201e] dark:text-stone-100">
        <EditorCommandPlugin
          command={command}
          onSelectionChange={onSelectionChange}
        />
        {!nativeSelectionMenu && <SelectionFormatToolbar />}
        <div className="w-full px-5 pt-7 pb-24">
          <div className="relative">
            <RichTextPlugin
              contentEditable={
                <ContentEditable
                  className="min-h-[65vh] text-base leading-[1.6] [overflow-wrap:anywhere] outline-none"
                  aria-label="Note editor"
                  aria-placeholder="Start writing…"
                  placeholder={
                    <div className="pointer-events-none absolute top-0 left-0 text-base text-stone-400 dark:text-stone-500">
                      Start writing…
                    </div>
                  }
                />
              }
              ErrorBoundary={LexicalErrorBoundary}
            />
            <HistoryPlugin />
            <ListPlugin />
            <CheckListPlugin />
            <TablePlugin hasHorizontalScroll />
            <MarkdownShortcutPlugin transformers={TRANSFORMERS} />
          </div>
        </div>
      </main>
    </LexicalComposer>
  );
}
