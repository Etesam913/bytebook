import type { DOMImperativeFactory } from 'expo/dom';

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
export const textFormatOptions = [
  ['bold', 'Bold'],
  ['italic', 'Italic'],
  ['underline', 'Underline'],
  ['strikethrough', 'Strikethrough'],
] as const;

export type TextFormat = (typeof textFormatOptions)[number][0];
export type EditorAction =
  | { action: BlockType | 'undo' | 'redo' | 'link' }
  // selectedText guards native-menu formats against a stale selection.
  | { action: 'format'; format: TextFormat; selectedText?: string };
export type EditorSelectionState = { block: BlockType; formats: TextFormat[] };
export type EditorCommand = EditorAction & { id: number };

export function isBlockType(value: string): value is BlockType {
  return blockOptions.some(([type]) => type === value);
}

export function isTextFormat(value: string): value is TextFormat {
  return textFormatOptions.some(([format]) => format === value);
}

export interface EditorRef extends DOMImperativeFactory {
  requestSnapshot: (requestId: unknown) => void;
}

export type EditorSnapshot = { body: string };
