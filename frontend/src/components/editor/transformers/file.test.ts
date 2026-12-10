import { describe, expect, it } from 'bun:test';
import { $getRoot, $isElementNode, createEditor } from 'lexical';
import { $convertFromMarkdownString } from '@lexical/markdown';
// Enter the transformers <-> nodes import cycle via the index, as the app does
import './index';
import { createFileTransformer } from './file';
import { $isFileNode, FileNode } from '../nodes/file';
import { importThenExportMarkdown } from './test-utils';

type ImportedChild =
  | {
      type: 'file';
      alt: string;
      src: string;
      width: number;
      height?: number | undefined;
    }
  | { type: 'text'; text: string };

function importParagraphChildren(markdown: string, noteFolder = '') {
  const editor = createEditor({
    nodes: [FileNode],
    onError: (error) => {
      throw error;
    },
  });

  editor.update(
    () => {
      $convertFromMarkdownString(
        markdown,
        [createFileTransformer(noteFolder)],
        undefined,
        true
      );
    },
    { discrete: true }
  );

  let children: ImportedChild[] = [];
  editor.read(() => {
    const paragraph = $getRoot().getFirstChild();
    if (!$isElementNode(paragraph)) return;
    children = paragraph.getChildren().map((node): ImportedChild => {
      if ($isFileNode(node)) {
        const { width, height } = node.getDimensions();
        return {
          type: 'file',
          alt: node.getAltText(),
          src: node.getSrc(),
          width,
          height,
        };
      }
      return { type: 'text', text: node.getTextContent() };
    });
  });

  return children;
}

describe('FILE_TRANSFORMER import', () => {
  it('imports images without a width using the default size', () => {
    expect(importParagraphChildren('![cat](/x.png)')).toEqual([
      {
        type: 'file',
        alt: 'cat',
        src: '/x.png',
        width: 312,
        height: undefined,
      },
    ]);
  });

  it('keeps surrounding text when the image has no width', () => {
    expect(importParagraphChildren('before ![cat](/x.png) after')).toEqual([
      { type: 'text', text: 'before ' },
      {
        type: 'file',
        alt: 'cat',
        src: '/x.png',
        width: 312,
        height: undefined,
      },
      { type: 'text', text: ' after' },
    ]);
  });

  it('imports images with an empty alt', () => {
    expect(importParagraphChildren('![](/x.png)')).toEqual([
      {
        type: 'file',
        alt: '',
        src: '/x.png',
        width: 312,
        height: undefined,
      },
    ]);
  });

  it('parses width and height from the alt text', () => {
    expect(
      importParagraphChildren('![cat?width=200&height=100](/x.png)')
    ).toEqual([
      { type: 'file', alt: 'cat', src: '/x.png', width: 200, height: 100 },
    ]);
  });

  it.each([
    'why? because=1',
    'What is this?.png',
    '  which? a+b%20c & d  ',
    'cat?width=abc',
    'cat?width=200&caption=small',
    'cat?width=200&height=0',
    'cat&width=200',
    'what? the label says &width=200',
  ])('preserves literal alt text %j across saves', (alt) => {
    const markdown = `![${alt}](/x.png)`;

    const saved = importThenExportMarkdown(markdown);
    const reopened = importParagraphChildren(saved);

    expect(reopened).toEqual([
      { type: 'file', alt, src: '/x.png', width: 312, height: undefined },
    ]);
    expect(importThenExportMarkdown(saved)).toBe(saved);
  });

  it('reads dimensions after a literal question mark without changing the caption', () => {
    const children = importParagraphChildren(
      '![Why? A+B or C%20D?width=201.5&height=100](/x.png)'
    );

    expect(children).toEqual([
      {
        type: 'file',
        alt: 'Why? A+B or C%20D',
        src: '/x.png',
        width: 201.5,
        height: 100,
      },
    ]);
  });
});

describe('FILE_TRANSFORMER round trip', () => {
  it('does not accumulate trailing spaces on load/save', () => {
    const markdown = 'before ![cat?width=200](/x.png) after';

    expect(importThenExportMarkdown(markdown)).toBe(markdown);
    expect(importThenExportMarkdown(importThenExportMarkdown(markdown))).toBe(
      markdown
    );
  });

  it('round-trips an image on its own line', () => {
    const markdown = '![cat?width=200](/x.png)';

    expect(importThenExportMarkdown(markdown)).toBe(markdown);
  });

  it.each([
    '![cat?width=200&height=100](/x.png)',
    '![?width=200](/x.png)',
    '![cat?mode=dark&width=200](/x.png)',
  ])('round-trips %s', (markdown) => {
    const result = importThenExportMarkdown(markdown);

    expect(result).toBe(markdown);
  });
});

describe('FILE_TRANSFORMER relative paths', () => {
  it('resolves a relative image against the note folder', () => {
    expect(importParagraphChildren('![i](img%20one.png)', 'projects')).toEqual([
      {
        type: 'file',
        alt: 'i',
        src: '/notes/projects/img one.png',
        width: 312,
        height: undefined,
      },
    ]);
  });

  it('round-trips a relative image and re-relativizes a longer path', () => {
    const markdown = '![i?width=200](../ideas/img%20one.png)';

    expect(importThenExportMarkdown(markdown, 'projects')).toBe(markdown);
    expect(
      importThenExportMarkdown(
        '![i?width=200](../projects/img.png)',
        'projects'
      )
    ).toBe('![i?width=200](img.png)');
  });

  it.each([
    'https://x.com/a.png',
    'http://localhost:5173/notes/projects/assets/a.png',
    'assets/localhost/a.png',
  ])('preserves the attachment target %s on save', (src) => {
    const markdown = `![i?width=200](${src})`;

    expect(importThenExportMarkdown(markdown, 'projects')).toBe(markdown);
  });
});
