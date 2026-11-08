'use dom';

import './editor.css';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { FORMAT_TEXT_COMMAND, REDO_COMMAND, UNDO_COMMAND } from 'lexical';

function Toolbar() {
  const [editor] = useLexicalComposerContext();
  const buttonClass = 'rounded-md px-2.5 py-2.5 text-sm whitespace-nowrap text-[#343430] active:bg-[#efeee9]';

  return (
    <div className="flex items-center gap-0.5 overflow-x-auto border-b border-[#e9e8e3] p-2" aria-label="Formatting toolbar">
      <button className={buttonClass} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'bold')}><strong>Bold</strong></button>
      <button className={buttonClass} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'italic')}><em>Italic</em></button>
      <button className={buttonClass} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'underline')}><u>Underline</u></button>
      <span className="mx-[3px] h-6 border-l border-[#e3e2dc]" />
      <button className={buttonClass} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}>Undo</button>
      <button className={buttonClass} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}>Redo</button>
    </div>
  );
}

export default function Editor(_props: { dom?: import('expo/dom').DOMProps }) {
  return (
    <LexicalComposer initialConfig={{
      namespace: 'BytebookMobilePrototype',
      onError(error) { throw error; },
      theme: { paragraph: 'mb-[0.7em]', text: { bold: 'font-bold', italic: 'italic', underline: 'underline' } },
    }}>
      <main className="mx-auto min-h-screen max-w-[720px] bg-[#f8f7f4] px-[18px] py-6 font-sans text-[#20201e]">
        <h1 className="mb-[5px] text-[25px] font-bold tracking-[-0.03em]">Editor prototype</h1>
        <p className="mb-5 text-sm text-[#73736d]">Try typing and formatting on your device.</p>
        <div className="overflow-hidden rounded-xl border border-[#e3e2dc] bg-white">
          <Toolbar />
          <div className="relative">
            <RichTextPlugin
              contentEditable={<ContentEditable className="min-h-[320px] p-[18px] text-base leading-[1.6] [overflow-wrap:anywhere] outline-none" aria-label="Note editor" aria-placeholder="Start writing…" placeholder={<div className="pointer-events-none absolute top-[18px] left-[18px] text-base text-[#a6a69e]">Start writing…</div>} />}
              ErrorBoundary={LexicalErrorBoundary}
            />
            <HistoryPlugin />
          </div>
        </div>
        <p className="mt-3.5 text-[13px] text-[#85857c]">Changes are temporary and are not saved.</p>
      </main>
    </LexicalComposer>
  );
}
