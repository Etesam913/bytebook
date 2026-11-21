import { mergeRegister } from '@lexical/utils';
import { useAtomValue, useSetAtom } from 'jotai';
import { SEARCH_NOTE } from '@bindings/util/event-names';
import {
  $getSelection,
  $getRoot,
  $isRangeSelection,
  BEFORE_INPUT_COMMAND,
  IS_APPLE_WEBKIT,
  $isNodeSelection,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  CLEAR_HISTORY_COMMAND,
  CLICK_COMMAND,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
  CONTROLLED_TEXT_INSERTION_COMMAND,
  CUT_COMMAND,
  FORMAT_TEXT_COMMAND,
  KEY_ARROW_DOWN_COMMAND,
  KEY_ARROW_UP_COMMAND,
  KEY_BACKSPACE_COMMAND,
  KEY_DOWN_COMMAND,
  KEY_ESCAPE_COMMAND,
  type LexicalEditor,
  PASTE_COMMAND,
  REDO_COMMAND,
  type TextFormatType,
  UNDO_COMMAND,
  SKIP_DOM_SELECTION_TAG,
} from 'lexical';
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useState,
  useRef,
} from 'react';
import { draggedGhostElementAtom, previousMarkdownAtom } from '../atoms';
import type { EditorBlockTypes, FloatingDataType, Frontmatter } from '@/types';
import {
  overrideClickCommand,
  overrideControlledTextInsertion,
  overrideEscapeKeyCommand,
  overrideUndoRedoCommand,
  overrideUpDownKeyCommand,
} from '../utils/note-commands';
import { handleMarkdownPaste } from '../utils/markdown/paste';
import { handleKeyboardShortcuts } from '../utils/toolbar/hotkeys';
import { parseFrontMatter } from '../utils/markdown/note-metadata';
import { OPEN_LINK_EDITOR_COMMAND } from '../nodes/link';
import { $openLinkEditor, updateToolbar } from '../utils/toolbar/toolbar';
import { useCurrentWindowWailsEvent } from '@hooks/events';
import { $importNoteMarkdown } from '../utils/markdown/document';
import type { PlaceholderLineData } from '../types';
import { updatePlaceholderLineData } from '../utils/toolbar/placeholder-line';
import type { FilePath } from '@utils/path';

// Apply each fetched snapshot once, including across development effect replays.
export function useApplyNoteMarkdown({
  editor,
  filePath,
  overflowContainerRef,
  markdown,
  setFrontmatter,
}: {
  editor: LexicalEditor;
  filePath: FilePath;
  overflowContainerRef: RefObject<HTMLDivElement | null>;
  markdown: string;
  setFrontmatter: Dispatch<SetStateAction<Frontmatter>>;
}) {
  const setPreviousMarkdown = useSetAtom(previousMarkdownAtom);

  const applied = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (applied.current === markdown) return;
    applied.current = markdown;
    // A replacement snapshot starts its own undo history.
    editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
    setPreviousMarkdown({ markdown });

    editor.update(
      () => {
        const { frontMatter, content } = parseFrontMatter(markdown);
        setFrontmatter(frontMatter);

        $importNoteMarkdown(content, filePath.folder);

        overflowContainerRef.current?.scrollTo(0, 0);
      },
      { tag: ['note:initial-load', SKIP_DOM_SELECTION_TAG] }
    );
  }, [
    editor,
    markdown,
    filePath.folder,
    overflowContainerRef,
    setFrontmatter,
    setPreviousMarkdown,
  ]);
}

/**
 * These are the events that are registered to the toolbar
 * It overrides up/down arrow keys to handle node selection
 * It also updates the toolbar when the selection changes
 */
export function useToolbarEvents({
  editor,
  setDisabled,
  setCurrentSelectionFormat,
  setCurrentBlockType,
  setCanUndo,
  setCanRedo,
  setIsNodeSelection,
  setFloatingData,
  noteContainerRef,
  setPlaceholderLineData,
  noteFolder,
}: {
  editor: LexicalEditor;
  setDisabled: Dispatch<SetStateAction<boolean>>;
  setCurrentSelectionFormat: Dispatch<SetStateAction<TextFormatType[]>>;
  setCurrentBlockType: Dispatch<SetStateAction<EditorBlockTypes>>;
  setCanUndo: Dispatch<SetStateAction<boolean>>;
  setCanRedo: Dispatch<SetStateAction<boolean>>;
  setIsNodeSelection: Dispatch<SetStateAction<boolean>>;
  setFloatingData: Dispatch<SetStateAction<FloatingDataType>>;
  noteContainerRef: RefObject<HTMLDivElement | null>;
  setPlaceholderLineData: Dispatch<SetStateAction<PlaceholderLineData>>;
  noteFolder: string;
}) {
  const draggedGhostElement = useAtomValue(draggedGhostElementAtom);

  useEffect(() => {
    return mergeRegister(
      editor.registerCommand(
        FORMAT_TEXT_COMMAND,
        (format) => {
          // Skip subscript and superscript formatting
          if (format === 'subscript' || format === 'superscript') {
            return true;
          }
          return false;
        },
        COMMAND_PRIORITY_HIGH
      ),
      // Read DOM geometry after Lexical reconciles the current selection.
      editor.registerUpdateListener(({ editorState }) => {
        editorState.read(() => {
          updateToolbar({
            editor,
            setDisabled,
            setCurrentSelectionFormat,
            setCurrentBlockType,
            setIsNodeSelection,
            setFloatingData,
            noteContainerRef,
          });
        });
        updatePlaceholderLineData({
          editor,
          noteContainerRef,
          setPlaceholderLineData,
        });
      }),
      editor.registerCommand(
        BEFORE_INPUT_COMMAND,
        (event) => {
          // WebKit's native character insertion checks the selection against
          // every content-visibility block. Lexical can commit an ordinary
          // keystroke directly, leaving replacements and IME to the browser.
          if (!IS_APPLE_WEBKIT || $getRoot().getChildrenSize() < 128)
            return false;
          if (event.inputType !== 'insertText' || !event.cancelable)
            return false;
          if (event.isComposing || editor.isComposing()) return false;

          const text = event.data;
          if (text?.length !== 1 || text === '\n') return false;

          const selection = $getSelection();
          const targetRange = event.getTargetRanges()[0];
          if (
            !$isRangeSelection(selection) ||
            !selection.isCollapsed() ||
            !targetRange?.collapsed
          )
            return false;

          const handled = editor.dispatchCommand(
            CONTROLLED_TEXT_INSERTION_COMMAND,
            text
          );
          if (handled) event.preventDefault();
          return handled;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        CONTROLLED_TEXT_INSERTION_COMMAND,
        (e) => {
          return overrideControlledTextInsertion(
            e,
            editor,
            draggedGhostElement
          );
        },
        COMMAND_PRIORITY_HIGH
      ),
      editor.registerCommand(
        KEY_ARROW_UP_COMMAND,
        (event) => overrideUpDownKeyCommand(event, 'up'),
        // This priority is needed for arrow key to work with command picker
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        KEY_ARROW_DOWN_COMMAND,
        (event) => overrideUpDownKeyCommand(event, 'down'),
        // This priority is needed for arrow key to work with command picker
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        PASTE_COMMAND,
        (event) => {
          const selection = $getSelection();
          // When using a node selection, let lexical handle the paste command
          if (selection && $isNodeSelection(selection)) {
            return true;
          }
          // Convert pasted plain-text markdown (e.g. `**abc**`) into formatted
          // nodes. Without this, only typed markdown shortcuts trigger
          // formatting and pasted markdown stays as literal text.
          if (event instanceof ClipboardEvent) {
            return handleMarkdownPaste({ event, editor, noteFolder });
          }
          return false;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        CUT_COMMAND,
        () => {
          const selection = $getSelection();
          if (selection && $isNodeSelection(selection)) {
            const nodes = selection.getNodes();
            // cmd+x in a code block should not cut the whole code block, it should cut the selected text inside of the code block.
            // The code block maintains its own selection logic as it is using codemirror.
            if (nodes.some((node) => node.getType() === 'code-block')) {
              return true;
            }
          }
          return false;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        CAN_UNDO_COMMAND,
        (canUndo) => {
          setCanUndo(canUndo);
          return true;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        KEY_BACKSPACE_COMMAND,
        (e) => {
          const selection = $getSelection();
          if ($isNodeSelection(selection)) {
            const nodes = selection.getNodes();
            let isInProhibitedNode = false;
            nodes.forEach((node) => {
              // Backspace in code block could mean you are deleting code instead of the whole block.
              if (node.getType() === 'code-block') {
                isInProhibitedNode = true;
                return;
              }
              node.remove();
            });
            if (!isInProhibitedNode) {
              e.preventDefault();
              return true;
            }
          }
          return false;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        CAN_REDO_COMMAND,
        (canRedo) => {
          setCanRedo(canRedo);
          return true;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        UNDO_COMMAND,
        overrideUndoRedoCommand,
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        REDO_COMMAND,
        overrideUndoRedoCommand,
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        CLICK_COMMAND,
        overrideClickCommand,
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        OPEN_LINK_EDITOR_COMMAND,
        () => $openLinkEditor({ editor, setFloatingData, noteContainerRef }),
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        (event: KeyboardEvent) => {
          return handleKeyboardShortcuts(event, editor);
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        KEY_ESCAPE_COMMAND,
        overrideEscapeKeyCommand,
        COMMAND_PRIORITY_LOW
      )
    );
  }, [
    editor,
    setCurrentSelectionFormat,
    setCurrentBlockType,
    setDisabled,
    setCanRedo,
    setCanUndo,
    setIsNodeSelection,
    setFloatingData,
    noteContainerRef,
    draggedGhostElement,
    setPlaceholderLineData,
    noteFolder,
  ]);
}

/**
 * Custom hook to handle the "search:note" Wails event.
 * Toggles the search UI open/closed when the event is received for the current window.
 */
export function useSearchNoteEvent(): [
  boolean,
  Dispatch<SetStateAction<boolean>>,
] {
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useCurrentWindowWailsEvent(SEARCH_NOTE, () => {
    setIsSearchOpen((prev) => !prev);
  });

  return [isSearchOpen, setIsSearchOpen];
}
