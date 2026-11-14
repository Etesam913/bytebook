import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getSelection,
  $isRangeSelection,
  FORMAT_TEXT_COMMAND,
  type RangeSelection,
} from 'lexical';
import { useEffect, useState } from 'react';
import { textFormatOptions, type TextFormat } from '../editor-bridge';

const formatStyles = {
  bold: { text: 'B', className: 'font-bold' },
  italic: { text: 'I', className: 'italic' },
  underline: { text: 'U', className: 'underline' },
  strikethrough: { text: 'S', className: 'line-through decoration-2' },
};

function getActiveFormats(selection: RangeSelection) {
  return textFormatOptions
    .map(([format]) => format)
    .filter((format) => selection.hasFormat(format));
}

export function SelectionFormatToolbar() {
  const [editor] = useLexicalComposerContext();
  const [floating, setFloating] = useState<{
    left: number;
    top: number;
    formats: TextFormat[];
  } | null>(null);

  useEffect(() => {
    function updatePosition() {
      const selection = window.getSelection();
      const root = editor.getRootElement();
      if (
        !selection ||
        selection.isCollapsed ||
        !selection.rangeCount ||
        !root?.contains(selection.anchorNode) ||
        !root.contains(selection.focusNode)
      ) {
        setFloating(null);
        return;
      }

      const rect = selection.getRangeAt(0).getBoundingClientRect();
      const width = 216;
      const left = Math.max(
        8,
        Math.min(
          window.innerWidth - width - 8,
          rect.left + rect.width / 2 - width / 2
        )
      );
      const top = rect.top >= 58 ? rect.top - 52 : rect.bottom + 8;
      editor.getEditorState().read(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection) || selection.isCollapsed()) {
          setFloating(null);
          return;
        }
        setFloating({
          left,
          top: Math.max(8, top),
          formats: getActiveFormats(selection),
        });
      });
    }

    document.addEventListener('selectionchange', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);

    const unregisterUpdate = editor.registerUpdateListener(
      ({ editorState }) => {
        editorState.read(() => {
          const selection = $getSelection();
          if (!$isRangeSelection(selection) || selection.isCollapsed()) return;
          const formats = getActiveFormats(selection);
          setFloating((current) => current && { ...current, formats });
        });
      }
    );

    return () => {
      document.removeEventListener('selectionchange', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
      unregisterUpdate();
    };
  }, [editor]);

  if (!floating) return null;

  return (
    <div
      role="toolbar"
      aria-label="Text formatting"
      style={{ left: floating.left, top: floating.top }}
      className="fixed z-40 flex w-[216px] items-center justify-center gap-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 p-1 shadow-lg"
    >
      {textFormatOptions.map(([format, label]) => {
        const { text, className } = formatStyles[format];
        const active = floating.formats.includes(format);

        return (
          <button
            key={format}
            type="button"
            aria-label={label}
            aria-pressed={active}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, format)}
            className={`h-10 w-11 rounded-lg text-base active:bg-stone-200 dark:active:bg-stone-700 ${className} ${active ? 'bg-stone-200 dark:bg-stone-700' : ''}`}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}
