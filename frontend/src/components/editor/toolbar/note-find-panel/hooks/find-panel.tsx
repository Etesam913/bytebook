import {
  $getNodeByKey,
  $createRangeSelection,
  $getSelection,
  $isTextNode,
  $setSelection,
  BaseSelection,
  LexicalEditor,
} from 'lexical';
import { useEffect, useRef, useState } from 'react';
import { clearFindHighlight, highlightMatch } from '../utils/highlight';
import {
  getAdjacentMatchIndex,
  performSearch,
  type MatchData,
} from '../utils/find';

/**
 * Manages search state and functionality for the find panel.
 */
export function useFindPanelSearch({
  editor,
  isSearchOpen,
}: {
  editor: LexicalEditor;
  isSearchOpen: boolean;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [matchData, setMatchData] = useState<MatchData[]>([]);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(-1);
  const previousSelectionRef = useRef<BaseSelection | null>(null);

  // Searches the editor for the term and highlights the first match, if any
  const handleSearch = (term: string) => {
    setSearchTerm(term);
    const matches = performSearch(editor, term);
    setMatchData(matches);
    setCurrentMatchIndex(matches.length === 0 ? -1 : 0);
    const firstMatch = matches[0];
    if (firstMatch) highlightMatch(editor, firstMatch);
    else clearFindHighlight(editor);
  };

  useEffect(() => () => clearFindHighlight(editor), [editor]);

  // Remember the editor selection so it can be restored once the panel closes
  useEffect(() => {
    if (!isSearchOpen) return;
    editor.read(() => {
      previousSelectionRef.current = $getSelection()?.clone() ?? null;
    });
  }, [isSearchOpen, editor]);

  // Runs after the exit animation so the selection change is not visible mid-fade
  const handleExitComplete = () => {
    clearFindHighlight(editor);
    editor.update(() => {
      const match = matchData[currentMatchIndex];
      const node = match ? $getNodeByKey(match.nodeKey) : null;
      const endNode = match ? $getNodeByKey(match.endNodeKey) : null;
      if (match && $isTextNode(node) && $isTextNode(endNode)) {
        const selection = $createRangeSelection();
        selection.setTextNodeRange(node, match.start, endNode, match.end + 1);
        $setSelection(selection);
      } else if (previousSelectionRef.current) {
        $setSelection(previousSelectionRef.current);
      }
    });
  };

  const navigate = (direction: 'next' | 'previous') => {
    const index = getAdjacentMatchIndex({
      current: currentMatchIndex,
      total: matchData.length,
      direction,
    });
    setCurrentMatchIndex(index);
    const match = matchData[index];
    if (match) highlightMatch(editor, match);
  };

  return {
    searchTerm,
    handleSearch,
    matchData,
    currentMatchIndex,
    handleExitComplete,
    navigateToNextMatch: () => navigate('next'),
    navigateToPreviousMatch: () => navigate('previous'),
  };
}
