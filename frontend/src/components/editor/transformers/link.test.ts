import '@/test/setup';
import { describe, expect, it } from 'bun:test';
import { $getRoot, $isElementNode } from 'lexical';
import { $isLinkNode } from '@lexical/link';
import { importMarkdown, importThenExportMarkdown } from './test-utils';

function importedLinkUrl(markdown: string, noteFolder: string) {
  let url: string | undefined;
  importMarkdown(markdown, noteFolder).read(() => {
    const paragraph = $getRoot().getFirstChild();
    if (!$isElementNode(paragraph)) return;
    url = paragraph.getChildren().find($isLinkNode)?.getURL();
  });

  return url;
}

describe('LINK relative note links', () => {
  it('resolves a relative link against the note folder', () => {
    const markdown = '[b](../ideas/my%20note.md#intro)';

    expect(importedLinkUrl(markdown, 'projects')).toBe(
      'wails:/notes/ideas/my note.md#intro'
    );
    expect(importThenExportMarkdown(markdown, 'projects')).toBe(markdown);
  });

  it('writes a same-folder link as a bare file name', () => {
    expect(importThenExportMarkdown('[c](../projects/c.md)', 'projects')).toBe(
      '[c](c.md)'
    );
  });

  it('keeps the trailing slash of a folder link', () => {
    const markdown = '[ideas](../ideas/)';

    expect(importedLinkUrl(markdown, 'projects')).toBe('wails:/notes/ideas/');
    expect(importThenExportMarkdown(markdown, 'projects')).toBe(markdown);
  });

  it('reads links the backend encoded differently', () => {
    expect(importedLinkUrl('[d](doc%20%281%29.md)', 'projects')).toBe(
      'wails:/notes/projects/doc (1).md'
    );
    expect(importedLinkUrl('[d](a@b.md)', 'projects')).toBe(
      'wails:/notes/projects/a@b.md'
    );
  });

  it('does not treat a root-relative link as a note link', () => {
    expect(importedLinkUrl('[b](/notes/ideas/b.md)', 'projects')).toBe(
      '/notes/ideas/b.md'
    );
  });

  it('relativizes a link inside a table cell', () => {
    const exported = importThenExportMarkdown(
      '| [c](../projects/c.md) |\n| --- |',
      'projects'
    );

    expect(exported).toContain('[c](c.md)');
  });
});

describe('LINK round trip', () => {
  it('does not throw on a literal % in an external URL', () => {
    const exported = importThenExportMarkdown('[pct](https://x.com/100%)');

    expect(exported).toBe('[pct](https%3A%2F%2Fx.com%2F100%25)');
    expect(importThenExportMarkdown(exported)).toBe(exported);
  });

  it('does not throw on a literal % in an internal path', () => {
    expect(importThenExportMarkdown('[note](folder/100%.md)')).toBe(
      '[note](folder/100%25.md)'
    );
  });

  it('round-trips encoded external URLs', () => {
    const markdown = '[x](https%3A%2F%2Fx.com%2Fa%20b)';

    expect(importThenExportMarkdown(markdown)).toBe(markdown);
  });
});
