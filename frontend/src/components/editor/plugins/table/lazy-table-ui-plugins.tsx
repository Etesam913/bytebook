import { lazy, Suspense, useEffect, useState } from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { TableNode } from '@lexical/table';
import { $nodesOfType } from 'lexical';

const TableActionMenuPlugin = lazy(() =>
  import('./table-actions-menu').then((module) => ({
    default: module.TableActionMenuPlugin,
  }))
);

const TableHoverActionsPlugin = lazy(() =>
  import('./table-hover-actions').then((module) => ({
    default: module.TableHoverActionsPlugin,
  }))
);

// Defers table UI plugins until the document actually contains a table.
export function LazyTableUIPlugins({
  anchorElem,
}: {
  anchorElem: HTMLElement;
}) {
  const [editor] = useLexicalComposerContext();
  const [hasTable, setHasTable] = useState(() =>
    editor.getEditorState().read(() => $nodesOfType(TableNode).length > 0)
  );

  useEffect(() => {
    if (hasTable) return;
    return editor.registerMutationListener(TableNode, (mutations) => {
      for (const mutation of mutations.values()) {
        if (mutation === 'created') {
          setHasTable(true);
          return;
        }
      }
    });
  }, [editor, hasTable]);

  if (!hasTable) return null;

  return (
    <Suspense fallback={null}>
      <TableActionMenuPlugin anchorElem={anchorElem} />
      <TableHoverActionsPlugin anchorElem={anchorElem} />
    </Suspense>
  );
}
