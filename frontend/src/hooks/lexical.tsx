import { useEffect, useState } from 'react';
import { $getSelection, $isNodeSelection, LexicalEditor } from 'lexical';

/*
 * A React hook that tracks whether a specific node is part of the current node selection in a Lexical editor.
 * isSelected from useLexicalNodeSelection cannot be used as it also determines when a node is in a range selcetion
 * Returns a boolean indicating whether the specified node is currently in a node selection
 */
export function useNodeInNodeSelection(editor: LexicalEditor, key: string) {
  const [isInNodeSelection, setIsInNodeSelection] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const checkNodeSelection = () => {
      if (!isMounted) return;

      editor.read(() => {
        const selection = $getSelection();
        setIsInNodeSelection($isNodeSelection(selection) && selection.has(key));
      });
    };

    // Check initial state
    checkNodeSelection();

    const unregister = editor.registerUpdateListener(() => {
      checkNodeSelection();
    });

    return () => {
      isMounted = false; // Prevent updates after component unmount.
      unregister();
    };
  }, [editor, key]);

  return isInNodeSelection;
}
