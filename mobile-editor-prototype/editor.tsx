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
import { $createParagraphNode, $getRoot, $getSelection, $isRangeSelection, $setSelection, FORMAT_TEXT_COMMAND, REDO_COMMAND, UNDO_COMMAND, type RangeSelection, type TextFormatType } from 'lexical';
import { useEffect, useRef, useState } from 'react';

const blockOptions = [
  ['paragraph', 'Paragraph'],
  ['h1', 'Heading 1'],
  ['h2', 'Heading 2'],
  ['h3', 'Heading 3'],
  ['h4', 'Heading 4'],
  ['h5', 'Heading 5'],
  ['h6', 'Heading 6'],
  ['quote', 'Quote'],
  ['bullet', 'Bulleted list'],
  ['number', 'Numbered list'],
  ['check', 'Checklist'],
] as const;
type BlockType = (typeof blockOptions)[number][0];

const formats: { type: TextFormatType; label: string; text: string; className: string }[] = [
  { type: 'bold', label: 'Bold', text: 'B', className: 'font-bold' },
  { type: 'italic', label: 'Italic', text: 'I', className: 'italic' },
  { type: 'underline', label: 'Underline', text: 'U', className: 'underline' },
  { type: 'strikethrough', label: 'Strikethrough', text: 'S', className: 'line-through' },
];

function EditorControls() {
  const [editor] = useLexicalComposerContext();
  const [block, setBlock] = useState<BlockType>('paragraph');
  const [open, setOpen] = useState(false);
  const [floating, setFloating] = useState<{ left: number; top: number; formats: TextFormatType[] } | null>(null);
  const lastSelection = useRef<RangeSelection | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => editor.registerUpdateListener(({ editorState }) => {
    editorState.read(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) return;
      lastSelection.current = selection.clone();
      setFloating((current) => current && !selection.isCollapsed() ? { ...current, formats: formats.filter(({ type }) => selection.hasFormat(type)).map(({ type }) => type) } : current);
      const node = selection.anchor.getNode();
      const list = $getNearestNodeOfType(node, ListNode);
      const element = node.getTopLevelElementOrThrow();
      if ($isListNode(list)) setBlock(list.getListType());
      else if ($isHeadingNode(element)) setBlock(element.getTag());
      else if ($isQuoteNode(element)) setBlock('quote');
      else setBlock('paragraph');
    });
  }), [editor]);

  useEffect(() => {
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
  }, [editor]);

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);

  function changeBlock(type: BlockType) {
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
    setOpen(false);
    editor.focus();
  }

  return (
    <>
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-stone-200 bg-[#f8f7f4] px-4 py-2">
        <div className="relative" ref={menuRef}>
          <button type="button" aria-haspopup="menu" aria-expanded={open} onPointerDown={(event) => event.preventDefault()} onClick={() => setOpen(!open)} className="flex min-h-11 min-w-36 items-center justify-between gap-4 rounded-lg px-3 text-sm font-medium active:bg-stone-200">
            {blockOptions.find(([value]) => value === block)?.[1]} <span aria-hidden="true">⌄</span>
          </button>
          {open && <div role="menu" className="absolute top-full left-0 z-30 max-h-[60vh] w-48 overflow-y-auto rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
            {blockOptions.map(([value, label]) => <button key={value} role="menuitem" type="button" onPointerDown={(event) => event.preventDefault()} onClick={() => changeBlock(value)} className={`block min-h-11 w-full rounded-lg px-3 text-left text-sm active:bg-stone-100 ${value === block ? 'bg-stone-100 font-semibold' : ''}`}>{label}</button>)}
          </div>}
        </div>
        <div className="flex gap-1">
          <button type="button" aria-label="Undo" onPointerDown={(event) => event.preventDefault()} onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)} className="min-h-11 min-w-11 rounded-lg text-xl active:bg-stone-200">↶</button>
          <button type="button" aria-label="Redo" onPointerDown={(event) => event.preventDefault()} onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)} className="min-h-11 min-w-11 rounded-lg text-xl active:bg-stone-200">↷</button>
        </div>
      </div>
      {floating && <div role="toolbar" aria-label="Text formatting" style={{ left: floating.left, top: floating.top }} className="fixed z-40 flex w-[216px] items-center justify-center gap-1 rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
        {formats.map(({ type, label, text, className }) => <button key={type} type="button" aria-label={label} aria-pressed={floating.formats.includes(type)} onPointerDown={(event) => event.preventDefault()} onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, type)} className={`h-10 w-11 rounded-lg text-base active:bg-stone-200 ${className} ${floating.formats.includes(type) ? 'bg-stone-200' : ''}`}>{text}</button>)}
      </div>}
    </>
  );
}

export default function Editor(_props: { dom?: import('expo/dom').DOMProps }) {
  return (
    <LexicalComposer initialConfig={{
      namespace: 'BytebookMobilePrototype',
      nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode],
      onError(error) { throw error; },
      theme: {
        paragraph: 'mb-[0.7em]',
        heading: { h1: 'mb-3 text-3xl font-bold', h2: 'mb-3 text-2xl font-bold', h3: 'mb-3 text-xl font-bold', h4: 'mb-3 text-lg font-bold', h5: 'mb-3 text-base font-bold', h6: 'mb-3 text-sm font-bold' },
        quote: 'my-3 border-l-4 border-stone-300 pl-4 text-stone-600',
        list: { ul: 'my-3 list-disc pl-6', ol: 'my-3 list-decimal pl-6', listitem: 'my-1', checklist: 'my-3 list-none pl-1', listitemChecked: 'relative my-1 pl-7 line-through before:absolute before:left-0 before:content-["☑"]', listitemUnchecked: 'relative my-1 pl-7 before:absolute before:left-0 before:content-["☐"]' },
        text: { bold: 'font-bold', italic: 'italic', underline: 'underline', strikethrough: 'line-through', underlineStrikethrough: 'underline line-through' },
      },
    }}>
      <main className="min-h-screen bg-[#f8f7f4] font-sans text-[#20201e]">
        <EditorControls />
        <div className="mx-auto max-w-[720px] px-5 pt-7 pb-24">
          <input aria-label="Note title" placeholder="Untitled" className="mb-6 w-full border-0 bg-transparent text-3xl font-bold tracking-tight outline-none placeholder:text-stone-400" />
          <div className="relative">
            <RichTextPlugin contentEditable={<ContentEditable className="min-h-[65vh] text-base leading-[1.6] [overflow-wrap:anywhere] outline-none" aria-label="Note editor" aria-placeholder="Start writing…" placeholder={<div className="pointer-events-none absolute top-0 left-0 text-base text-stone-400">Start writing…</div>} />} ErrorBoundary={LexicalErrorBoundary} />
            <HistoryPlugin />
            <ListPlugin />
            <CheckListPlugin />
          </div>
        </div>
      </main>
    </LexicalComposer>
  );
}
