import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SEARCH_INDEX_UPDATE } from '@bindings/util/event-names';
import { GetLinkedMentions } from '@bindings/services/searchservice';
import { useWailsEvent } from '@hooks/events';
import type { FilePath } from '@utils/path';
import { getBackendResponseData } from '@utils/query';
import { queryKeys } from '@utils/query-keys';

const LINKED_MENTIONS_PAGE_SIZE = 100;

export function useLinkedMentionsQuery(filePath: FilePath) {
  const pathToNote = filePath.fullPath;
  const queryKey = queryKeys.linkedMentions(pathToNote);
  const queryClient = useQueryClient();

  useWailsEvent(SEARCH_INDEX_UPDATE, () => {
    void queryClient.invalidateQueries({ queryKey });
  });

  return useQuery({
    queryKey,
    queryFn: async () => {
      const mentions = await getBackendResponseData(
        GetLinkedMentions(pathToNote, LINKED_MENTIONS_PAGE_SIZE)
      );

      // Full paths of the notes that link here, without the note itself.
      return (mentions ?? [])
        .map(({ folder, note }) => (folder ? `${folder}/${note}` : note))
        .filter((mentionPath) => mentionPath !== pathToNote);
    },
  });
}
