import { $dfs } from '@lexical/utils';
import {
  $getRoot,
  $isElementNode,
  $isTextNode,
  LexicalEditor,
  TextNode,
} from 'lexical';

export type MatchData = {
  start: number;
  // Inclusive offset in endNodeKey, which may differ from nodeKey.
  end: number;
  nodeKey: string;
  endNodeKey: string;
};

/*
 * Performs a case-insensitive search for the given term in the editor content.
 * Returns array of match data for all found matches
 */
export function performSearch(
  editor: LexicalEditor,
  searchTerm: string
): MatchData[] {
  const matches: MatchData[] = [];

  if (!searchTerm.trim()) {
    return matches;
  }

  const normalizedSearchTerm = searchTerm.toLowerCase().trim();

  editor.read(() => {
    let textNodes: TextNode[] = [];

    const searchTextRun = () => {
      let offset = 0;
      const spans = textNodes.map((node) => {
        const text = node.getTextContent().toLowerCase();
        const span = { node, text, offset };
        offset += text.length;
        return span;
      });
      const text = spans.map((span) => span.text).join('');
      let startIndex = text.indexOf(normalizedSearchTerm);

      while (startIndex !== -1) {
        const endIndex = startIndex + normalizedSearchTerm.length - 1;
        const first = spans.find(
          (span) => startIndex < span.offset + span.text.length
        )!;
        const last = spans.find(
          (span) => endIndex < span.offset + span.text.length
        )!;
        matches.push({
          start: startIndex - first.offset,
          end: endIndex - last.offset,
          nodeKey: first.node.getKey(),
          endNodeKey: last.node.getKey(),
        });
        startIndex = text.indexOf(normalizedSearchTerm, startIndex + 1);
      }
      textNodes = [];
    };

    // Inline formatting and links share a text run; blocks and non-text leaves
    // (such as line breaks or code editors) interrupt it.
    for (const { node } of $dfs($getRoot())) {
      if ($isTextNode(node)) {
        textNodes.push(node);
      } else if (!$isElementNode(node) || !node.isInline()) {
        searchTextRun();
      }
    }
    searchTextRun();
  });

  return matches;
}

export function getAdjacentMatchIndex({
  current,
  total,
  direction,
}: {
  current: number;
  total: number;
  direction: 'next' | 'previous';
}) {
  if (!total) return -1;
  if (direction === 'next') return (current + 1) % total;
  return current <= 0 ? total - 1 : current - 1;
}
