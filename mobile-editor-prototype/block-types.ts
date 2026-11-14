export const blockOptions = [
  ['paragraph', 'Paragraph'],
  ['h1', 'Heading 1'],
  ['h2', 'Heading 2'],
  ['h3', 'Heading 3'],
  ['h4', 'Heading 4'],
  ['h5', 'Heading 5'],
  ['h6', 'Heading 6'],
  ['quote', 'Quote'],
  ['code', 'Code block'],
  ['bullet', 'Bulleted list'],
  ['number', 'Numbered list'],
  ['check', 'Checklist'],
] as const;

export type BlockType = (typeof blockOptions)[number][0];
export const textFormats = ['bold', 'italic', 'underline', 'strikethrough'] as const;
export type TextFormat = (typeof textFormats)[number];
export type EditorCommand = { id: number; action: BlockType | 'undo' | 'redo' | 'link' } | { id: number; action: 'format'; format: TextFormat; selectedText: string };

export function isBlockType(value: string): value is BlockType {
  return blockOptions.some(([type]) => type === value);
}

export function isTextFormat(value: string): value is TextFormat {
  return textFormats.some((format) => format === value);
}

