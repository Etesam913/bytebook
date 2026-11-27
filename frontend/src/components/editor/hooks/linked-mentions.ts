import { useQuery } from '@tanstack/react-query';
import { GetLinkedMentions } from '@bindings/services/searchservice';
import type { FilePath } from '@utils/path';
import { queryKeys } from '@utils/query-keys';

const LINKED_MENTIONS_PAGE_SIZE = 100;

export function useLinkedMentionsQuery(filePath: FilePath) {
  const pathToNote = filePath.fullPath;

  return useQuery({
    queryKey: queryKeys.linkedMentions(pathToNote),
    queryFn: async () => {
      const res = await GetLinkedMentions(
        pathToNote,
        LINKED_MENTIONS_PAGE_SIZE
      );

      // Full paths of the notes that link here, without the note itself.
      return (res.data ?? [])
        .map(({ folder, note }) => (folder ? `${folder}/${note}` : note))
        .filter((mentionPath) => mentionPath !== pathToNote);
    },
    refetchInterval: 3000,
  });
}
