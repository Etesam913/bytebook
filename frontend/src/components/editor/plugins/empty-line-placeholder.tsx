import { useProjectSettingsQuery } from '@hooks/project-settings';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  $isTextNode,
  type ElementNode,
  type LexicalEditor,
} from 'lexical';
import { type RefObject, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRefState } from '../hooks/ref-state';
import { $isNodeInsideTable } from '../utils/table/table';

type PlaceholderLineData = {
  show: boolean;
  position: { top: number; left: number };
  parentKey: string | null;
};

const HIDDEN_PLACEHOLDER_LINE: PlaceholderLineData = {
  show: false,
  position: { top: 0, left: 0 },
  parentKey: null,
};

function isValidEmptyParagraph(parentNode: ElementNode): boolean {
  if (!$isParagraphNode(parentNode) || $isNodeInsideTable(parentNode))
    return false;
  return (
    parentNode.getChildrenSize() === 0 && parentNode.getTextContent() === ''
  );
}

function getRelativePosition(element: HTMLElement, container: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  return {
    top: rect.top - containerRect.top,
    left: rect.left - containerRect.left,
  };
}

// Returns null unless the caret sits alone on an empty paragraph.
function readPlaceholderLine(
  editor: LexicalEditor,
  container: HTMLElement | null
): PlaceholderLineData | null {
  return editor.getEditorState().read(() => {
    const selection = $getSelection();
    if (!$isRangeSelection(selection) || !selection.isCollapsed()) return null;

    const anchorNode = selection.anchor.getNode();
    const parentNode = $isTextNode(anchorNode)
      ? anchorNode.getParent()
      : anchorNode;
    if (!parentNode || !isValidEmptyParagraph(parentNode)) return null;

    const parentKey = parentNode.getKey();
    const parentDOM = editor.getElementByKey(parentKey);
    if (!parentDOM || !container) return null;

    return {
      show: true,
      parentKey,
      position: getRelativePosition(parentDOM, container),
    };
  });
}

// Shows a hint when the caret is on an empty line with a collapsed selection.
export function EmptyLinePlaceholderPlugin({
  noteContainerRef,
}: {
  noteContainerRef: RefObject<HTMLDivElement | null>;
}) {
  const [editor] = useLexicalComposerContext();
  const [placeholderLineData, setPlaceholderLineData] =
    useState<PlaceholderLineData>(HIDDEN_PLACEHOLDER_LINE);
  const {
    data: {
      appearance: { showEmptyLinePlaceholder, editorFontFamily },
    },
  } = useProjectSettingsQuery();
  const noteContainerElement = useRefState(noteContainerRef);

  // Read DOM geometry after Lexical reconciles the current selection.
  useEffect(() => {
    return editor.registerUpdateListener(() => {
      const next = readPlaceholderLine(editor, noteContainerRef.current);
      setPlaceholderLineData((prev) => {
        if (next) return next;
        return prev.show ? HIDDEN_PLACEHOLDER_LINE : prev;
      });
    });
  }, [editor, noteContainerRef]);

  function updatePlaceholderPosition() {
    const { parentKey } = placeholderLineData;
    if (!parentKey || !noteContainerElement) {
      return;
    }

    const parentDOM = editor.getElementByKey(parentKey);
    if (!parentDOM) {
      setPlaceholderLineData((prev) => ({ ...prev, show: false }));
      return;
    }

    const position = getRelativePosition(parentDOM, noteContainerElement);
    setPlaceholderLineData((prev) => ({ ...prev, position }));
  }

  // Watch for layout changes in the note container
  // Mainly handles the case where the table of contents being shown causes the placeholder
  // line to intersect with the table of contents.
  useEffect(() => {
    if (!noteContainerElement) return;

    const resizeObserver = new ResizeObserver(() => {
      updatePlaceholderPosition();
    });

    resizeObserver.observe(noteContainerElement);

    return () => {
      resizeObserver.disconnect();
    };
  }, [noteContainerElement, placeholderLineData.parentKey, editor]);

  if (
    !placeholderLineData.show ||
    !noteContainerElement ||
    !showEmptyLinePlaceholder
  ) {
    return null;
  }

  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none select-none text-zinc-400 dark:text-zinc-500 absolute whitespace-nowrap"
      style={{
        position: 'absolute',
        transform: `translate(calc(${placeholderLineData.position.left}px + 0.1875rem), ${placeholderLineData.position.top}px)`,
        fontFamily: editorFontFamily || 'var(--editor-default-font-family)',
        fontSize: 'var(--editor-font-size)',
        // Match the paragraph's line box so the hint stays vertically
        // centered on the line at any editor line-height setting.
        lineHeight: 'calc(var(--editor-font-size) * var(--editor-line-height))',
      }}
    >
      Type &quot;/&quot; to insert an element or &quot;@&quot; to link a file
    </div>,
    noteContainerElement
  );
}
