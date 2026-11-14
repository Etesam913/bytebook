import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $setSelection,
  FORMAT_TEXT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
  type LexicalEditor,
  type RangeSelection,
} from 'lexical';
import { useEffect, useRef } from 'react';
import type {
  BlockType,
  EditorCommand,
  EditorSelectionState,
} from '../../editor-bridge';
import { $getBlockType, $setBlockType } from '../blocks';
import { editLink } from '../link-command';
import { $getActiveFormats, $isAttached } from '../selection';

function formatText({
  editor,
  command,
  last,
}: {
  editor: LexicalEditor;
  command: Extract<EditorCommand, { action: 'format' }>;
  last: RangeSelection | null;
}) {
  editor.update(() => {
    const current = $getSelection();
    if (command.selectedText === undefined) {
      // Keyboard-bar formats apply to the caret too, so typing picks them up.
      if (!$isRangeSelection(current)) {
        if (!last || !$isAttached(last)) return;
        $setSelection(last.clone());
      }
    } else {
      const selection =
        $isRangeSelection(current) &&
        !current.isCollapsed() &&
        current.getTextContent() === command.selectedText
          ? current
          : last;
      if (
        !selection ||
        selection.isCollapsed() ||
        !$isAttached(selection) ||
        selection.getTextContent() !== command.selectedText
      )
        return;
      $setSelection(selection.clone());
    }
    editor.dispatchCommand(FORMAT_TEXT_COMMAND, command.format);
  });
}

function setBlock({
  editor,
  block,
  last,
}: {
  editor: LexicalEditor;
  block: BlockType;
  last: RangeSelection | null;
}) {
  editor.update(() => {
    let selection = $getSelection();
    if (!$isRangeSelection(selection) && last) {
      $setSelection(last.clone());
      selection = $getSelection();
    }
    if (!$isRangeSelection(selection)) selection = $getRoot().selectEnd();
    if ($isRangeSelection(selection))
      $setBlockType({ editor, selection, block });
  });
}

export function EditorCommandPlugin({
  command,
  onSelectionChange,
}: {
  command: EditorCommand | null;
  onSelectionChange: (selection: EditorSelectionState) => Promise<void>;
}) {
  const [editor] = useLexicalComposerContext();
  const lastSelection = useRef<RangeSelection | null>(null);
  const lastState = useRef('paragraph:');
  const lastCommand = useRef<number | null>(null);

  useEffect(() => {
    function onFocus(event: FocusEvent) {
      if (
        event.target instanceof Node &&
        !editor.getRootElement()?.contains(event.target)
      ) {
        lastSelection.current = null;
      }
    }
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, [editor]);

  useEffect(
    () =>
      editor.registerUpdateListener(({ editorState }) => {
        editorState.read(() => {
          const selection = $getSelection();
          if (!$isRangeSelection(selection)) return;
          lastSelection.current = selection.clone();

          const block = $getBlockType(selection);
          const formats = $getActiveFormats(selection);
          const state = `${block}:${formats.join()}`;
          if (state !== lastState.current) {
            lastState.current = state;
            void onSelectionChange({ block, formats });
          }
        });
      }),
    [editor, onSelectionChange]
  );

  useEffect(() => {
    if (!command || command.id === lastCommand.current) return;
    lastCommand.current = command.id;

    const { action } = command;
    if (action === 'undo' || action === 'redo') {
      editor.dispatchCommand(
        action === 'undo' ? UNDO_COMMAND : REDO_COMMAND,
        undefined
      );
      return;
    }
    if (action === 'link') {
      editLink(editor, lastSelection.current);
      return;
    }
    const last = lastSelection.current;
    if (action === 'format') formatText({ editor, command, last });
    else setBlock({ editor, block: action, last });
  }, [command, editor]);

  return null;
}
