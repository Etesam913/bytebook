'use dom';

import './editor.css';
import { $isListNode, INSERT_CHECK_LIST_COMMAND, INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND, ListItemNode, ListNode } from '@lexical/list';
import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $createHeadingNode, $createQuoteNode, $isHeadingNode, $isQuoteNode, HeadingNode, QuoteNode } from '@lexical/rich-text';
import { $setBlocksType } from '@lexical/selection';
import { $getNearestNodeOfType } from '@lexical/utils';
import { $createParagraphNode, $getNodeByKey, $getRoot, $getSelection, $isRangeSelection, $setSelection, FORMAT_TEXT_COMMAND, REDO_COMMAND, UNDO_COMMAND, type RangeSelection, type TextFormatType } from 'lexical';
import { useEffect, useRef, useState } from 'react';
import type { BlockType, EditorCommand } from './block-types';

const formats: { type: TextFormatType; label: string; text: string; className: string }[] = [
  { type: 'bold', label: 'Bold', text: 'B', className: 'font-bold' },
  { type: 'italic', label: 'Italic', text: 'I', className: 'italic' },
  { type: 'underline', label: 'Underline', text: 'U', className: 'underline' },
  { type: 'strikethrough', label: 'Strikethrough', text: 'S', className: 'line-through decoration-2' },
];

function EditorControls({ command, onBlockChange, nativeSelectionMenu }: { command: EditorCommand | null; onBlockChange: (block: BlockType) => Promise<void>; nativeSelectionMenu: boolean }) {
  const [editor] = useLexicalComposerContext();
  const [floating, setFloating] = useState<{ left: number; top: number; formats: TextFormatType[] } | null>(null);
  const lastSelection = useRef<RangeSelection | null>(null);
  const lastBlock = useRef<BlockType>('paragraph');
  const lastCommand = useRef<number | null>(null);

  useEffect(() => {
    function onFocus(event: FocusEvent) {
      if (event.target instanceof Node && !editor.getRootElement()?.contains(event.target)) {
        lastSelection.current = null;
      }
    }
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, [editor]);

  useEffect(() => editor.registerUpdateListener(({ editorState }) => {
    editorState.read(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) return;
      lastSelection.current = selection.clone();
      setFloating((current) => current && !selection.isCollapsed() ? { ...current, formats: formats.filter(({ type }) => selection.hasFormat(type)).map(({ type }) => type) } : current);
      const node = selection.anchor.getNode();
      const list = $getNearestNodeOfType(node, ListNode);
      const element = node.getTopLevelElementOrThrow();
      const block: BlockType = $isListNode(list) ? list.getListType() : $isHeadingNode(element) ? element.getTag() : $isQuoteNode(element) ? 'quote' : 'paragraph';
      if (block !== lastBlock.current) {
        lastBlock.current = block;
        void onBlockChange(block);
      }
    });
  }), [editor, onBlockChange]);

  useEffect(() => {
    if (nativeSelectionMenu) return;
    function updateSelection() {
      const domSelection = window.getSelection();
      const root = editor.getRootElement();
      if (!domSelection || domSelection.isCollapsed || !domSelection.rangeCount || !root?.contains(domSelection.anchorNode) || !root.contains(domSelection.focusNode)) {
        setFloating(null);
        return;
      }
      const rect = domSelection.getRangeAt(0).getBoundingClientRect();
      const width = 216;
      const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left + rect.width / 2 - width / 2));
      const top = rect.top >= 58 ? rect.top - 52 : rect.bottom + 8;
      editor.getEditorState().read(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection) || selection.isCollapsed()) {
          setFloating(null);
          return;
        }
        setFloating({ left, top: Math.max(8, top), formats: formats.filter(({ type }) => selection.hasFormat(type)).map(({ type }) => type) });
      });
    }
    document.addEventListener('selectionchange', updateSelection);
    window.addEventListener('scroll', updateSelection, true);
    window.addEventListener('resize', updateSelection);
    return () => {
      document.removeEventListener('selectionchange', updateSelection);
      window.removeEventListener('scroll', updateSelection, true);
      window.removeEventListener('resize', updateSelection);
    };
  }, [editor, nativeSelectionMenu]);

  useEffect(() => {
    if (!command || command.id === lastCommand.current) return;
    lastCommand.current = command.id;
    if (command.action === 'undo' || command.action === 'redo') {
      editor.dispatchCommand(command.action === 'undo' ? UNDO_COMMAND : REDO_COMMAND, undefined);
      return;
    }
    if (command.action === 'format') {
      editor.update(() => {
        const current = $getSelection();
        const selection = $isRangeSelection(current) && !current.isCollapsed() && current.getTextContent() === command.selectedText
          ? current
          : lastSelection.current;
        if (!selection || selection.isCollapsed() || !$getNodeByKey(selection.anchor.key) || !$getNodeByKey(selection.focus.key) || selection.getTextContent() !== command.selectedText) return;
        $setSelection(selection.clone());
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, command.format);
      });
      return;
    }
    const type = command.action;
    editor.update(() => {
      let selection = $getSelection();
      if (!$isRangeSelection(selection) && lastSelection.current) {
        $setSelection(lastSelection.current.clone());
        selection = $getSelection();
      }
      if (!$isRangeSelection(selection)) selection = $getRoot().selectEnd();
      if (!$isRangeSelection(selection)) return;
      if (type === 'bullet') editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
      else if (type === 'number') editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
      else if (type === 'check') editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined);
      else if (type === 'paragraph') $setBlocksType(selection, () => $createParagraphNode());
      else if (type === 'quote') $setBlocksType(selection, () => $createQuoteNode());
      else $setBlocksType(selection, () => $createHeadingNode(type));
    });
  }, [command, editor]);

  return (
    <>
      {floating && <div role="toolbar" aria-label="Text formatting" style={{ left: floating.left, top: floating.top }} className="fixed z-40 flex w-[216px] items-center justify-center gap-1 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-black p-1 shadow-lg">
        {formats.map(({ type, label, text, className }) => <button key={type} type="button" aria-label={label} aria-pressed={floating.formats.includes(type)} onPointerDown={(event) => event.preventDefault()} onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, type)} className={`h-10 w-11 rounded-lg text-base active:bg-stone-200 dark:active:bg-stone-700 ${className} ${floating.formats.includes(type) ? 'bg-stone-200 dark:bg-stone-700' : ''}`}>{text}</button>)}
      </div>}
    </>
  );
}

export default function Editor({ command, onBlockChange, nativeSelectionMenu }: { dom?: import('expo/dom').DOMProps; command: EditorCommand | null; onBlockChange: (block: BlockType) => Promise<void>; nativeSelectionMenu: boolean }) {
  return (
    <LexicalComposer initialConfig={{
      namespace: 'BytebookMobilePrototype',
      nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode],
      onError(error) { throw error; },
      theme: {
        paragraph: 'mb-[0.7em]',
        heading: { h1: 'mb-3 text-3xl font-bold', h2: 'mb-3 text-2xl font-bold', h3: 'mb-3 text-xl font-bold', h4: 'mb-3 text-lg font-bold', h5: 'mb-3 text-base font-bold', h6: 'mb-3 text-sm font-bold' },
        quote: 'my-3 border-l-4 border-stone-300 dark:border-stone-600 pl-4 text-stone-600 dark:text-stone-400',
        list: { ul: 'my-3 list-disc pl-6', ol: 'my-3 list-decimal pl-6', listitem: 'my-1', checklist: 'my-3 list-none pl-1', listitemChecked: 'relative my-1 pl-7 line-through before:absolute before:left-0 before:content-["☑"]', listitemUnchecked: 'relative my-1 pl-7 before:absolute before:left-0 before:content-["☐"]' },
        text: { bold: 'font-bold', italic: 'italic', underline: 'underline', strikethrough: 'line-through decoration-2', underlineStrikethrough: '[text-decoration-line:underline_line-through] decoration-2' },
      },
    }}>
      <main className="w-full min-w-0 flex-1 min-h-screen bg-white dark:bg-black font-sans text-[#20201e] dark:text-stone-100">
        <EditorControls command={command} onBlockChange={onBlockChange} nativeSelectionMenu={nativeSelectionMenu} />
        <div className="w-full px-5 pt-7 pb-24">
          <div className="relative">
            <RichTextPlugin contentEditable={<ContentEditable className="min-h-[65vh] text-base leading-[1.6] [overflow-wrap:anywhere] outline-none" aria-label="Note editor" aria-placeholder="Start writing…" placeholder={<div className="pointer-events-none absolute top-0 left-0 text-base text-stone-400 dark:text-stone-500">Start writing…</div>} />} ErrorBoundary={LexicalErrorBoundary} />
            <HistoryPlugin />
            <ListPlugin />
            <CheckListPlugin />
          </div>
        </div>
      </main>
    </LexicalComposer>
  );
}
