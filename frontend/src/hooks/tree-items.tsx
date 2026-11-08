import { allPathsQueries } from '@hooks/all-paths';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AddFolder } from '@bindings/services/folderservice';
import { AddNoteToFolder } from '@bindings/services/noteservice';
import {
  createFilePath,
  createFolderPath,
  joinPath,
  stripTrailingSlash,
} from '@utils/path';
import { getBackendResponseData } from '@utils/query';
import { navigateToPath } from '@utils/routes';
import { NAME_CHARS } from '@utils/string-formatting';
import { importFilesToFolder } from '@utils/import-files';

type TreeItemType = 'folder' | 'file';

export type AddTreeItemVariables = {
  parentFolderPath: string | null;
  addType: TreeItemType;
  newName: string;
};

/**
 * A mutation hook for adding new tree items (folders or notes). Validates the
 * name, creates the item via the backend service, and navigates to the newly
 * created item. The `folder:create` / `file:create` watcher event that follows
 * inserts the new path into the @pierre/trees model.
 */
export function useAddTreeItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      parentFolderPath,
      addType,
      newName,
    }: AddTreeItemVariables) => {
      const trimmedName = newName.trim();
      if (!NAME_CHARS.test(trimmedName)) {
        throw new Error(
          'Names can only contain letters, numbers, spaces, hyphens, and underscores.'
        );
      }
      const newItemPath =
        addType === 'folder'
          ? createFolderPath(joinPath(parentFolderPath, trimmedName))
          : createFilePath(joinPath(parentFolderPath, `${trimmedName}.md`));
      if (!newItemPath) {
        throw new Error(`"${trimmedName}" is not a valid name`);
      }

      await getBackendResponseData(
        newItemPath.type === 'folder'
          ? AddFolder(stripTrailingSlash(newItemPath.fullPath))
          : AddNoteToFolder(
              stripTrailingSlash(parentFolderPath ?? ''),
              trimmedName
            )
      );

      queryClient.setQueryData(allPathsQueries.all().queryKey, (paths) => {
        if (!paths || paths.includes(newItemPath.fullPath)) return paths;
        return [...paths, newItemPath.fullPath];
      });
      navigateToPath(newItemPath);

      return { addType, newPath: newItemPath.fullPath };
    },
  });
}

/**
 * Shared state machine for the inline "create folder/note" flows (the sidebar
 * tree header and the folder view's create card). Owns the pending item type,
 * the name input value, and the submit/cancel handling around
 * `useAddTreeItemMutation`.
 */
export function useCreateTreeItemForm({
  parentFolderPath,
}: {
  parentFolderPath: string | null;
}) {
  const {
    mutate: addTreeItem,
    isPending,
    error,
    reset,
  } = useAddTreeItemMutation();
  const [creatingItemType, setCreatingItemType] = useState<TreeItemType | null>(
    null
  );
  const [name, setName] = useState('');

  function startCreating(itemType: TreeItemType) {
    reset();
    setName('');
    setCreatingItemType(itemType);
  }

  function cancelCreating() {
    reset();
    setName('');
    setCreatingItemType(null);
  }

  function submit() {
    const trimmedName = name.trim();
    if (!trimmedName || !creatingItemType) {
      cancelCreating();
      return;
    }
    if (isPending) return;
    addTreeItem(
      { parentFolderPath, addType: creatingItemType, newName: trimmedName },
      { onSuccess: cancelCreating }
    );
  }

  const errorText =
    error instanceof Error ? error.message : error ? 'An error occurred' : '';

  return {
    creatingItemType,
    name,
    setName,
    isPending,
    errorText,
    startCreating,
    cancelCreating,
    submit,
  };
}

/**
 * A mutation hook for adding dropped local files to a folder path in the tree.
 */
export function useAddDroppedFilesToFolderMutation() {
  return useMutation({
    mutationFn: importFilesToFolder,
  });
}
