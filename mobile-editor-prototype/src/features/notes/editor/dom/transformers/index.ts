import {
  BOLD_ITALIC_STAR,
  BOLD_ITALIC_UNDERSCORE,
  BOLD_STAR,
  BOLD_UNDERSCORE,
  CHECK_LIST,
  CODE,
  HEADING,
  INLINE_CODE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  ORDERED_LIST,
  QUOTE,
  STRIKETHROUGH,
  UNORDERED_LIST,
  type Transformer,
} from '@lexical/markdown';
import { FILE_TRANSFORMER } from './file';
import { HR } from './horizontal-rule';
import { INLINE_CODE_EXPORT } from './inline-code';
import { LINK } from './link';
import { createTableTransformer } from './table';

// Same set and order as the desktop editor's CUSTOM_TRANSFORMERS.
export const TRANSFORMERS: Transformer[] = [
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
  FILE_TRANSFORMER,
  LINK,
  // Desktop's code transformer targets its CodeMirror node; this one targets Lexical's CodeNode.
  CODE,
];

// Table cells hold Markdown themselves, so the table needs the list it joins.
TRANSFORMERS.push(createTableTransformer(TRANSFORMERS), INLINE_CODE);
