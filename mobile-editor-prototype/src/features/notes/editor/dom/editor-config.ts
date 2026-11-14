import { CodeNode } from '@lexical/code-core';
import { LinkNode } from '@lexical/link';
import { ListItemNode, ListNode } from '@lexical/list';
import type { InitialConfigType } from '@lexical/react/LexicalComposer';
import { HeadingNode, QuoteNode } from '@lexical/rich-text';

export const editorConfig: InitialConfigType = {
  namespace: 'BytebookMobilePrototype',
  nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, CodeNode, LinkNode],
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
      underlineStrikethrough:
        '[text-decoration-line:underline_line-through] decoration-2',
    },
  },
};
