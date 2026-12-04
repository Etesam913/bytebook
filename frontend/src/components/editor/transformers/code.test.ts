import { describe, expect, it } from 'bun:test';
import { $createParagraphNode, $getRoot, createEditor } from 'lexical';
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
} from '@lexical/markdown';
import { CodeNode } from '../nodes/code';
import { CODE_TRANSFORMER, extractCodeContent } from './code';

function roundTrip(markdown: string) {
  const editor = createEditor({
    nodes: [CodeNode],
    onError: (error) => {
      throw error;
    },
  });

  let output = '';
  editor.update(
    () => {
      $convertFromMarkdownString(markdown, [CODE_TRANSFORMER], undefined, true);
    },
    { discrete: true }
  );

  editor.read(() => {
    output = $convertToMarkdownString([CODE_TRANSFORMER], undefined, true);
  });
  return output;
}

describe('extractCodeContent', () => {
  it('returns an empty string when there are no lines between fences', () => {
    const code = extractCodeContent({
      startMatch: ['```python', 'python'],
      endMatch: ['```'],
      linesInBetween: null,
    });

    expect(code).toBe('');
  });

  it('keeps same-line fenced code after the parsed language', () => {
    const code = extractCodeContent({
      startMatch: ['```python print("Hello")```', 'python'],
      endMatch: ['```'],
      linesInBetween: [' print("Hello")'],
    });

    expect(code).toBe('python print("Hello")');
  });

  it('removes the markdown shortcut spacer for unfinished single-line blocks', () => {
    const code = extractCodeContent({
      startMatch: ['```python', 'python'],
      endMatch: null,
      linesInBetween: [' print("Hello")'],
    });

    expect(code).toBe('print("Hello")');
  });

  it('removes one spacer before the first content line in multi-line blocks', () => {
    const code = extractCodeContent({
      startMatch: ['```python', 'python'],
      endMatch: ['```'],
      linesInBetween: [' print("Hello")', 'print("Goodbye")', ''],
    });

    expect(code).toBe('print("Hello")\nprint("Goodbye")');
  });

  it('preserves leading blank lines in fenced code blocks', () => {
    const code = extractCodeContent({
      startMatch: [
        '```python id="b1a159bf-675b-49d5-b9f2-6afb4b69fb6f"',
        'python',
      ],
      endMatch: ['```'],
      linesInBetween: ['', '', '', 'print("Hello, World!")', '', '', ''],
    });

    expect(code).toBe('\n\nprint("Hello, World!")\n\n');
  });

  it('drops the empty remainders of the opening and closing fence lines', () => {
    const code = extractCodeContent({
      startMatch: ['```python id="abc"', 'python', 'id="abc"'],
      endMatch: ['```'],
      linesInBetween: ['', 'print(1)', ''],
    });

    expect(code).toBe('print(1)');
  });

  it('keeps the last line of an unterminated block', () => {
    const code = extractCodeContent({
      startMatch: ['```python', 'python'],
      endMatch: null,
      linesInBetween: ['', 'print(1)', ''],
    });

    expect(code).toBe('print(1)\n');
  });
});

describe('CODE_TRANSFORMER round trip', () => {
  it('exports a fenced block created by the typing shortcut', () => {
    const editor = createEditor({ nodes: [CodeNode] });

    editor.update(
      () => {
        const paragraph = $createParagraphNode();
        $getRoot().append(paragraph);
        CODE_TRANSFORMER.replace(
          paragraph,
          [],
          ['```python id="abc"', 'python', 'id="abc"'],
          null,
          null,
          false
        );
      },
      { discrete: true }
    );

    expect(
      editor.read(() => $convertToMarkdownString([CODE_TRANSFORMER]))
    ).toStartWith('```python id="abc"\n');
  });

  it('does not add blank lines on load/save', () => {
    const markdown = '```python id="abc"\nprint(1)\n```';

    expect(roundTrip(markdown)).toBe(markdown);
    expect(roundTrip(roundTrip(markdown))).toBe(markdown);
  });

  it('does not add backslashes to escaped quotes in the id', () => {
    const markdown = `\`\`\`python id="a\\"b\\'c"\nprint(1)\n\`\`\``;

    expect(roundTrip(markdown)).toBe(markdown);
    expect(roundTrip(roundTrip(markdown))).toBe(markdown);
  });

  it('ignores ids inside quoted properties and uses the last id', () => {
    const markdown =
      '```python title="id=\\"wrong\\"" id="first" id="last"\nprint(1)\n```';

    expect(roundTrip(markdown)).toBe('```python id="last"\nprint(1)\n```');
  });

  it('preserves intentional leading and trailing blank lines', () => {
    const markdown = '```python id="abc"\n\nprint(1)\n\n```';

    expect(roundTrip(markdown)).toBe(markdown);
  });
});
