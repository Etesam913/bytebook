import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  type ElementTransformer,
} from '@lexical/markdown';
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isParagraphNode,
  $isTextNode,
} from 'lexical';
import { getTransformers } from '../../transformers';

// Only take the bulk path for unambiguous prose. Digits at the beginning of a
// line can introduce a numbered list, even when the only punctuation is a dot.
const needsMarkdownParser = /[^\p{L}\p{M}\p{N} .,;:!?'"()\n]|^ *\d+[.)] /mu;

export function $importNoteMarkdown(markdown: string, folder: string) {
  if (needsMarkdownParser.test(markdown)) {
    $convertFromMarkdownString(
      markdown,
      getTransformers(folder),
      undefined,
      true
    );
    return;
  }

  const paragraphs = markdown.split('\n').map((line) => {
    const paragraph = $createParagraphNode();
    if (line) paragraph.append($createTextNode(line));
    return paragraph;
  });

  const root = $getRoot();
  root.splice(0, root.getChildrenSize(), paragraphs);
  if ($getSelection()) root.selectStart();
}

// Only used by the full-document exporter. Selection and clipboard exports
// may need to slice the text node at either end of the selection.
const plainParagraphExport: ElementTransformer = {
  type: 'element',
  dependencies: [],
  regExp: /(?!)/,
  replace: () => false,
  export(node) {
    if (!$isParagraphNode(node) || node.getChildrenSize() !== 1) return null;
    const text = node.getFirstChild();
    if (!$isTextNode(text) || !text.isSimpleText() || text.getFormat() !== 0)
      return null;
    const value = text.getTextContent();
    // Leave Markdown escaping to the regular exporter.
    return /[*_`~\\[\]<>&]/.test(value) ? null : value;
  },
};

export function $exportNoteMarkdown(folder: string) {
  return $convertToMarkdownString(
    [plainParagraphExport, ...getTransformers(folder)],
    undefined,
    true
  );
}
