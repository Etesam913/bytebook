import { useEffect } from 'react';
import type { FileTree as PierreFileTree } from '@pierre/trees';
import { useCurrentWindowWailsEvent } from '@hooks/events';
import { useAddDroppedFilesToFolderMutation } from '@hooks/tree-items';
import { installWailsDragHandlers } from '@utils/wails-drag';
import {
  EDITOR_CONTENT_DROP,
  FILE_TREE_CONTENT_DROP,
} from '@bindings/util/event-names';
import {
  clearDropTargetHighlight,
  resolveDropTargetFolder,
  updateDropTargetHighlight,
} from '../model/model-utils';

// Late native hover callbacks can re-apply the highlight, so clear again after short delays.
function clearHighlightSoon(model: PierreFileTree) {
  clearDropTargetHighlight(model);
  setTimeout(() => clearDropTargetHighlight(model), 50);
  setTimeout(() => clearDropTargetHighlight(model), 150);
}

/**
 * Subscribes to external OS file drop events over the file tree, resolves
 * the target folder path inside the shadow DOM, drives drop target highlights,
 * and executes the copy mutation.
 */
export function useTreeDrop(model: PierreFileTree) {
  const { mutate: addDroppedFilesToFolder } =
    useAddDroppedFilesToFolderMutation();

  useEffect(() => {
    const cleanup = () => clearHighlightSoon(model);

    const restoreWailsHooks = installWailsDragHandlers({
      onDragOver: (x, y) => {
        updateDropTargetHighlight({ model, x, y });
      },
      onDragLeave: cleanup,
      onPlatformFileDrop: cleanup,
    });

    window.addEventListener('drop', cleanup, true);
    window.addEventListener('dragend', cleanup, true);
    window.addEventListener('mouseup', cleanup, true);

    return () => {
      restoreWailsHooks?.();
      window.removeEventListener('drop', cleanup, true);
      window.removeEventListener('dragend', cleanup, true);
      window.removeEventListener('mouseup', cleanup, true);
      clearDropTargetHighlight(model);
    };
  }, [model]);

  useCurrentWindowWailsEvent(EDITOR_CONTENT_DROP, () =>
    clearHighlightSoon(model)
  );

  useCurrentWindowWailsEvent(FILE_TREE_CONTENT_DROP, (event) => {
    clearHighlightSoon(model);

    const droppedFiles = event.data.droppedFiles;
    if (!droppedFiles || droppedFiles.length === 0) return;

    const destinationFolder = resolveDropTargetFolder({
      model,
      x: event.data.x,
      y: event.data.y,
    });

    addDroppedFilesToFolder({
      folderPath: destinationFolder,
      filePaths: droppedFiles,
    });
  });
}
