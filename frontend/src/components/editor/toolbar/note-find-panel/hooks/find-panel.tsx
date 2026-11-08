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
import {
  MatchData,
  clearAllHighlights,
  highlightMatch,
} from '../utils/highlight';
import { performSearch, navigateToMatch } from '../utils/find';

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
    clearAllHighlights(editor);
    const matches = performSearch(editor, term);
    setMatchData(matches);
    setCurrentMatchIndex(matches.length === 0 ? -1 : 0);
    const firstMatch = matches[0];
    if (firstMatch) {
      highlightMatch(editor, firstMatch);
    }
  };

  // Remember the editor selection so it can be restored once the panel closes
  useEffect(() => {
    if (!isSearchOpen) return;
    editor.read(() => {
      previousSelectionRef.current = $getSelection()?.clone() ?? null;
    });
  }, [isSearchOpen, editor]);

  // Runs after the exit animation so the selection change is not visible mid-fade
  const handleExitComplete = () => {
    clearAllHighlights(editor);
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

  const navigate = (direction: 'next' | 'previous') =>
    navigateToMatch({
      editor,
      matchData,
      currentMatchIndex,
      setCurrentMatchIndex,
      direction,
    });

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
