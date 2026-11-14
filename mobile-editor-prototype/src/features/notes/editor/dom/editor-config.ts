import { CodeNode } from '@lexical/code-core';
import { LinkNode } from '@lexical/link';
import { ListItemNode, ListNode } from '@lexical/list';
import type { InitialConfigType } from '@lexical/react/LexicalComposer';
import { HorizontalRuleNode } from '@lexical/react/LexicalHorizontalRuleNode';
import { HeadingNode, QuoteNode } from '@lexical/rich-text';
import { TableCellNode, TableNode, TableRowNode } from '@lexical/table';
import { FileNode } from './nodes/file';

export const editorConfig: InitialConfigType = {
  namespace: 'BytebookMobilePrototype',
  nodes: [
    HeadingNode,
    QuoteNode,
    ListNode,
    ListItemNode,
    CodeNode,
    LinkNode,
    HorizontalRuleNode,
    TableNode,
    TableRowNode,
    TableCellNode,
    FileNode,
  ],
  onError(error) {
    throw error;
  },
  theme: {
    paragraph: 'mb-[0.7em]',
    heading: {
      h1: 'mb-3 text-3xl font-bold',
      h2: 'mb-3 text-2xl font-bold',
      h3: 'mb-3 text-xl font-bold',
      h4: 'mb-3 text-lg font-bold',
      h5: 'mb-3 text-base font-bold',
      h6: 'mb-3 text-sm font-bold',
    },
    quote:
      'my-3 border-l-4 border-stone-300 dark:border-stone-600 pl-4 text-stone-600 dark:text-stone-400',
    code: 'my-3 block whitespace-pre-wrap rounded-lg bg-zinc-100 p-3 font-mono text-sm dark:bg-zinc-800',
    link: 'text-blue-700 underline dark:text-blue-400',
    hr: 'my-4 border-t border-stone-300 dark:border-stone-600',
    hrSelected: 'outline-2 outline-offset-2 outline-blue-500',
    table: 'my-3 w-full table-fixed border-collapse text-sm',
    tableScrollableWrapper: 'max-w-full overflow-x-auto',
    tableCell:
      'relative w-25 min-w-25 border border-zinc-300 px-2 py-1.5 text-start align-top outline-none dark:border-zinc-500',
    tableCellHeader: 'bg-zinc-100 font-semibold dark:bg-zinc-800',
    tableCellSelected: 'bg-blue-100 dark:bg-blue-900/50',
    list: {
      ul: 'my-3 list-disc pl-6',
      ol: 'my-3 list-decimal pl-6',
      listitem: 'my-1',
      // Lexical also applies `ul` to checklists, so cancel its marker padding.
      checklist: 'list-none ps-0!',
      listitemChecked: 'checklist-item',
      listitemUnchecked: 'checklist-item',
    },
    text: {
      bold: 'font-bold',
      italic: 'italic',
      underline: 'underline',
      strikethrough: 'line-through decoration-2',
      code: 'rounded bg-zinc-100 px-1 py-0.5 font-mono text-[0.9em] dark:bg-zinc-800',
      underlineStrikethrough:
        '[text-decoration-line:underline_line-through] decoration-2',
    },
  },
};
