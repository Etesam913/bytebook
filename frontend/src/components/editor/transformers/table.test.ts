import { describe, expect, it } from 'bun:test';
import { $createTableNodeWithDimensions } from '@lexical/table';
import { $getRoot } from 'lexical';
import { $exportNoteMarkdown } from '../utils/markdown/document';
import { importMarkdown, importThenExportMarkdown } from './test-utils';

describe('TABLE round trip', () => {
  it('round-trips a table with a header row', () => {
    const markdown = ['| a   | b   |', '| --- | --- |', '| 1   | 2   |'].join(
      '\n'
    );

    expect(importThenExportMarkdown(markdown)).toBe(markdown);
  });

  it('exports a divider for a one-column table with row and column headers', () => {
    const editor = importMarkdown('');
    editor.update(
      () => $getRoot().clear().append($createTableNodeWithDimensions(2, 1)),
      { discrete: true }
    );

    const markdown = editor.read(() => $exportNoteMarkdown(''));

    expect(markdown.split('\n')).toContain('| --- |');
  });

  it('keeps escaped pipes inside a single cell', () => {
    const markdown = ['| a\\|b | 2   |', '| ---- | --- |'].join('\n');

    expect(importThenExportMarkdown(markdown)).toBe(markdown);
  });

  it('keeps escaped pipes inside inline code', () => {
    const markdown = ['| `c\\|d` | 2   |', '| ------ | --- |'].join('\n');

    expect(importThenExportMarkdown(markdown)).toBe(markdown);
  });
});
