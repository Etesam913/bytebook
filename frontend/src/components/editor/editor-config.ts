import { ListItemNode, ListNode } from '@lexical/list';
import {
  createLexicalComposerContext,
  type LexicalComposerContextWithEditor,
} from '@lexical/react/LexicalComposerContext';
import { observeEditorLayout } from './utils/grouped-layout';
import { HorizontalRuleNode } from '@lexical/react/LexicalHorizontalRuleNode';
import { HeadingNode, QuoteNode } from '@lexical/rich-text';
import { TableCellNode, TableNode, TableRowNode } from '@lexical/table';
import {
  $isRootNode,
  createEditor,
  type CreateEditorArgs,
  type EditorThemeClasses,
  SKIP_DOM_SELECTION_TAG,
  HISTORY_MERGE_TAG,
  LineBreakNode,
  ParagraphNode,
} from 'lexical';
import { $importNoteMarkdown } from './utils/markdown/document';
import { CodeNode } from './nodes/code';
import { FileNode } from './nodes/file';
import { AutoLinkNode, LinkNode } from '@lexical/link';
import {
  BytebookLinkNode,
  linkNodeReplacement,
  setLinkIconStyles,
} from './nodes/link';

// Catch any errors that occur during Lexical updates and log them
// or throw them as needed. If you don't throw them, Lexical will
// try to recover gracefully without losing user data.
function onError(error: Error) {
  console.error(error);
}

export const TABLE_SCROLLABLE_WRAPPER_CLASS =
  'PlaygroundEditorTheme__tableScrollableWrapper';

const theme: EditorThemeClasses = {
  internalLink: 'link-internal',
  link: 'link',
  quote: 'editor-quote',
  table: 'PlaygroundEditorTheme__table',
  tableCell: 'PlaygroundEditorTheme__tableCell',
  tableCellHeader: 'PlaygroundEditorTheme__tableCellHeader',
  tableCellSelected: 'PlaygroundEditorTheme__tableCellSelected',
  tableScrollableWrapper: TABLE_SCROLLABLE_WRAPPER_CLASS,
  tableSelection: 'PlaygroundEditorTheme__tableSelection',
  list: {
    ulDepth: ['root-ul', 'ul-1'],
    olDepth: ['root-ol', 'ol-1'],
    listitem: 'root-li',
    nested: {
      listitem: 'nested-li',
    },
    checklist: 'check-list',
    listitemChecked: 'PlaygroundEditorTheme__listItemChecked',
    listitemUnchecked: 'PlaygroundEditorTheme__listItemUnchecked',
  },
  text: {
    // Inline code renders as <code> rather than <mark>, even when highlighted.
    highlight: 'text-highlight',
    bold: 'text-bold',
    italic: 'text-italic',
    underline: 'text-underline',
    strikethrough: 'text-strikethrough',
  },
};

export const editorConfig = {
  namespace: 'note-editor',
  theme: theme,
  onError,
  nodes: [
    HeadingNode,
    QuoteNode,
    HorizontalRuleNode,
    LineBreakNode,
    LinkNode,
    ListNode,
    ListItemNode,
    ParagraphNode,
    FileNode,
    TableNode,
    TableCellNode,
    TableRowNode,
    CodeNode,
    AutoLinkNode,
    BytebookLinkNode,
    linkNodeReplacement,
  ],
} satisfies CreateEditorArgs;

// LexicalComposer does not forward DOM rendering options. Provide the same
// context to the existing rich-text plugins so reconciliation can place a new
// block before WebKit measures its caret or scrolls it into view.
export function createNoteComposer(
  content: string,
  folder: string
): LexicalComposerContextWithEditor {
  let layout: ReturnType<typeof observeEditorLayout> | undefined;
  const editor = createEditor({
    ...editorConfig,
    dom: {
      $decorateDOM(node) {
        if ($isRootNode(node)) layout?.flush();
      },
    },
  });

  let needsInitialImport = true;
  editor.registerRootListener((root) => {
    if (!root) return;
    setLinkIconStyles(root);
    layout = observeEditorLayout(root);
    // Let plugins register on the empty editor before importing. StrictMode can
    // detach and reattach the same root during this commit.
    queueMicrotask(() => {
      if (!needsInitialImport || editor.getRootElement() !== root) return;
      needsInitialImport = false;
      editor.update(() => $importNoteMarkdown(content, folder), {
        tag: ['note:initial-load', SKIP_DOM_SELECTION_TAG, HISTORY_MERGE_TAG],
      });
    });
    return () => {
      layout?.disconnect();
      layout = undefined;
    };
  });

  return [editor, createLexicalComposerContext(null, editorConfig.theme)];
}
