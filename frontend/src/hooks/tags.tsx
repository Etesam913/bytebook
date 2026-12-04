import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useWailsEvent } from './events';
import { SEARCH_INDEX_UPDATE } from '@bindings/util/event-names';
import { logger } from '@utils/logging';
import {
  DeleteTags,
  GetTags,
  GetTagsForNotes,
  SetTagsOnNotes,
} from '@bindings/services/tagsservice';
import { getBackendResponseData } from '@utils/query';
import { queryKeys } from '@utils/query-keys';
import { readStringArrayField } from '@utils/validation';

// Refresh tag queries after the search index changes.
export function useTagEvents() {
  const queryClient = useQueryClient();

  useWailsEvent(SEARCH_INDEX_UPDATE, () => {
    logger.event(SEARCH_INDEX_UPDATE);

    void queryClient.invalidateQueries({ queryKey: queryKeys.tags() });
    // Prefix invalidation: notes-tags queries are keyed by an array of paths
    // (possibly multiple, e.g. the edit-tag dialog), so a single-path key
    // would never partial-match them.
    void queryClient.invalidateQueries({
      queryKey: queryKeys.notesTagsAll(),
    });
  });
}

/*
 * Hook to fetch all tags in the project.
 *
 * Returns a query result containing an array of all tags.
 * The query will automatically refetch when tags are created, deleted or updated
 * via the useTags event handlers.
 */
export function useTagsQuery() {
  return useQuery({
    queryKey: queryKeys.tags(),
    queryFn: async (): Promise<string[]> =>
      (await getBackendResponseData(GetTags())) ?? [],
  });
}

/*
 * Returns a map of note path to its tags
 */
export const tagQueries = {
  forNotes: (paths: string[]) =>
    queryOptions({
      queryKey: queryKeys.notesTags(paths),
      queryFn: async () =>
        (await getBackendResponseData(GetTagsForNotes(paths))) ?? {},
    }),
};

export function useTagsForNotesQuery(paths: string[]) {
  return useQuery(tagQueries.forNotes(paths));
}

type EditTagsFormMutationVariables = {
  formData: FormData;
  filePaths: string[];
};

/**
 * Custom hook to handle editing tags for notes via form submission.
 * Extracts tag data from the submitted FormData and calls SetTagsOnNotes.
 */
export function useEditTagsFormMutation() {
  return useMutation({
    meta: { inlineError: true },
    mutationFn: async ({
      formData,
      filePaths,
    }: EditTagsFormMutationVariables) => {
      const tagNamesToAdd = readStringArrayField(formData, 'tag-names-to-add');
      const tagNamesToRemove = readStringArrayField(
        formData,
        'tag-names-to-remove'
      );

      await getBackendResponseData(
        SetTagsOnNotes({
          notePaths: filePaths,
          tagsToAdd: tagNamesToAdd,
          tagsToRemove: tagNamesToRemove,
        })
      );
      return true;
    },
  });
}

/**
 * Removes a single tag from a specific note/attachment.
 * Invalidates the tags query on success so the UI updates.
 */
export function useDeleteTagFromNoteMutation(filePath: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ tagToDelete }: { tagToDelete: string }) => {
      await getBackendResponseData(
        SetTagsOnNotes({
          notePaths: [filePath],
          tagsToAdd: [],
          tagsToRemove: [tagToDelete],
        })
      );
      return true;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.notesTagsAll(),
      });
    },
  });
}

type DeleteTagsMutationVariables = {
  tagsToDelete: string[];
};

/*
 * Deletes tags from all notes. Used for tag context-menu option.
 * Returns the mutation result.
 */
export function useDeleteTagsMutation() {
  return useMutation({
    meta: { inlineError: true },
    mutationFn: async (variables: DeleteTagsMutationVariables) => {
      await getBackendResponseData(DeleteTags(variables.tagsToDelete));
      return true;
    },
  });
}
