import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $setSelection,
  FORMAT_TEXT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
  type RangeSelection,
} from 'lexical';
import { useEffect, useRef } from 'react';
import {
  textFormatOptions,
  type EditorCommand,
  type EditorSelectionState,
} from '../../editor-bridge';
import { $getBlockType, $setBlockType } from '../blocks';
import { editLink } from '../link-command';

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
          const formats = textFormatOptions
            .map(([format]) => format)
            .filter((format) => selection.hasFormat(format));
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
    if (action === 'format') {
      editor.update(() => {
        const current = $getSelection();
        if (command.selectedText === undefined) {
          // Keyboard-bar formats apply to the caret too, so typing picks them up.
          if (!$isRangeSelection(current)) {
            const last = lastSelection.current;
            if (
              !last ||
              !$getNodeByKey(last.anchor.key) ||
              !$getNodeByKey(last.focus.key)
            )
              return;
            $setSelection(last.clone());
          }
          editor.dispatchCommand(FORMAT_TEXT_COMMAND, command.format);
          return;
        }
        const selection =
          $isRangeSelection(current) &&
          !current.isCollapsed() &&
          current.getTextContent() === command.selectedText
            ? current
            : lastSelection.current;

        if (
          !selection ||
          selection.isCollapsed() ||
          !$getNodeByKey(selection.anchor.key) ||
          !$getNodeByKey(selection.focus.key) ||
          selection.getTextContent() !== command.selectedText
        )
          return;

        $setSelection(selection.clone());
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, command.format);
      });
      return;
    }

    editor.update(() => {
      let selection = $getSelection();
      if (!$isRangeSelection(selection) && lastSelection.current) {
        $setSelection(lastSelection.current.clone());
        selection = $getSelection();
      }
      if (!$isRangeSelection(selection)) selection = $getRoot().selectEnd();
      if ($isRangeSelection(selection))
        $setBlockType({ editor, selection, block: action });
    });
  }, [command, editor]);

  return null;
}
