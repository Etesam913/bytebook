import { useQuery } from '@tanstack/react-query';
import {
  GetNoteMarkdown,
  SetNoteMarkdown,
} from '@bindings/services/noteservice';
import type { FilePath } from '@utils/path';
import { getBackendResponseData } from '@utils/query';
import { queryKeys } from '@utils/query-keys';

// Large writes travel across the bridge in chunks. Keep reads on reopen and
// subsequent saves behind the last submitted write for this file.
const pendingWrites = new Map<string, Promise<string | undefined>>();

export function writeNoteMarkdown(filePath: FilePath, markdown: string) {
  const path = filePath.fullPath;
  const previous = pendingWrites.get(path);
  const write = async () =>
    getBackendResponseData(
      SetNoteMarkdown({
        folderName: filePath.folder,
        noteTitle: filePath.noteWithoutExtension,
        markdown,
      })
    );
  const pending = previous ? previous.then(write, write) : write();
  pendingWrites.set(path, pending);
  const clear = () => {
    if (pendingWrites.get(path) === pending) pendingWrites.delete(path);
  };
  void pending.then(clear, clear);
  return pending;
}

export async function readNoteMarkdown(path: string) {
  // A failed save still leaves a readable on-disk version.
  await pendingWrites.get(path)?.catch(() => {});
  return (await getBackendResponseData(GetNoteMarkdown(path))) ?? '';
}

export function useNoteMarkdownQuery(filePath: FilePath, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.noteMarkdown(filePath.fullPath),
    // The watcher tracks the open document. Closed snapshots can be large and stale.
    gcTime: 0,
    enabled,
    queryFn: () => readNoteMarkdown(filePath.fullPath),
  });
}
