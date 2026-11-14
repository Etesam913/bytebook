'use dom';

import './editor.css';
import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import type { DOMProps } from 'expo/dom';
import type { EditorCommand, EditorSelectionState } from '../editor-bridge';
import { editorConfig } from './editor-config';
import { EditorCommandPlugin } from './plugins/editor-command';
import { SelectionFormatToolbar } from './selection-format-toolbar';

export default function Editor({
  command,
  onSelectionChange,
  nativeSelectionMenu,
}: {
  dom?: DOMProps;
  command: EditorCommand | null;
  onSelectionChange: (selection: EditorSelectionState) => Promise<void>;
  nativeSelectionMenu: boolean;
}) {
  return (
    <LexicalComposer initialConfig={editorConfig}>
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
          </div>
        </div>
      </main>
    </LexicalComposer>
  );
}
