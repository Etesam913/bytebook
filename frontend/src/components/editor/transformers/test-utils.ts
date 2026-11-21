import { createEditor, type LexicalEditor } from 'lexical';
import {
  $importNoteMarkdown,
  $exportNoteMarkdown,
} from '../utils/markdown/document';
import { editorConfig } from '../editor-config';

/** Creates a headless editor with the app's nodes and imports markdown into it. */
export function importMarkdown(
  markdown: string,
  noteFolder = ''
): LexicalEditor {
  const editor = createEditor({
    nodes: editorConfig.nodes,
    onError: (error) => {
      throw error;
    },
  });
  editor.update(
    () => {
      $importNoteMarkdown(markdown, noteFolder);
    },
    { discrete: true }
  );
  return editor;
}

/** Imports markdown into a headless editor with the app's nodes and exports it back. */
export function importThenExportMarkdown(markdown: string, noteFolder = '') {
  return importMarkdown(markdown, noteFolder).read(() =>
    $exportNoteMarkdown(noteFolder)
  );
}
