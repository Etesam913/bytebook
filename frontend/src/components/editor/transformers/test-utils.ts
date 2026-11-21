import { createEditor, type LexicalEditor } from 'lexical';
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
} from '@lexical/markdown';
// Enter the transformers <-> nodes import cycle via the index, as the app does
import { getTransformers } from './index';
import { editorConfig } from '../editor-config';

/** Creates a headless editor with the app's nodes and imports markdown into it. */
export function importMarkdown(
  markdown: string,
  noteFolder = ''
): LexicalEditor {
  const editor = createEditor({
    ...(editorConfig.nodes ? { nodes: editorConfig.nodes } : {}),
    onError: (error) => {
      throw error;
    },
  });
  editor.update(
    () => {
      $convertFromMarkdownString(
        markdown,
        getTransformers(noteFolder),
        undefined,
        true
      );
    },
    { discrete: true }
  );
  return editor;
}

/** Imports markdown into a headless editor with the app's nodes and exports it back. */
export function importThenExportMarkdown(markdown: string, noteFolder = '') {
  let output = '';
  importMarkdown(markdown, noteFolder).read(() => {
    output = $convertToMarkdownString(
      getTransformers(noteFolder),
      undefined,
      true
    );
  });
  return output;
}
