import {
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  HEADING,
  INLINE_CODE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  ORDERED_LIST,
  QUOTE,
  STRIKETHROUGH,
  UNORDERED_LIST,
  CHECK_LIST,
  type Transformer,
} from '@lexical/markdown';

// Import custom transformers
import { CODE_TRANSFORMER } from './code';
import { createFileTransformer } from './file';
import { createLinkTransformer } from './link';
import { createTableTransformer } from './table';
import { HR } from './horizontal-rule';
import { INLINE_CODE_EXPORT } from './inline-code';

const transformersByFolder = new Map<string, Transformer[]>();

// Link and file URLs are stored relative to the note, so the list is built per folder.
// Cached so MarkdownShortcutPlugin sees a stable array.
export function getTransformers(noteFolder: string): Transformer[] {
  const cached = transformersByFolder.get(noteFolder);
  if (cached) return cached;
  const transformers: Transformer[] = [
    HEADING,
    HR,
    CHECK_LIST,
    UNORDERED_LIST,
    ORDERED_LIST,
    QUOTE,
    BOLD_ITALIC_STAR,
    BOLD_ITALIC_UNDERSCORE,
    BOLD_STAR,
    BOLD_UNDERSCORE,
    ITALIC_STAR,
    ITALIC_UNDERSCORE,
    STRIKETHROUGH,
    INLINE_CODE_EXPORT,
    createFileTransformer(noteFolder),
    createLinkTransformer(noteFolder),
    CODE_TRANSFORMER,
    createTableTransformer(() => transformers),
    INLINE_CODE,
  ];
  transformersByFolder.set(noteFolder, transformers);
  return transformers;
}
