import { lazy } from 'react';
import { Button } from 'react-aria-components/Button';
import { Loader } from '@/icons/loader';
import { TagPlus } from '@/icons/tag-plus';
import {
  useDeleteTagFromNoteMutation,
  useTagsForNotesQuery,
} from '@hooks/tags';
import { useOpenEditTagsDialog } from '@hooks/dialogs';
import { FilePath } from '@utils/path';
import { CollapsibleSection } from '../collapsible-section';

const TagChips = lazy(() =>
  import('../bottom-bar/tag').then((module) => ({
    default: module.TagChips,
  }))
);

export function Tags({ filePath }: { filePath: FilePath }) {
  const { data: tagsMap, isLoading } = useTagsForNotesQuery([
    filePath.fullPath,
  ]);
  const openEditTagsDialog = useOpenEditTagsDialog();
  const { mutate: deleteTagFromNote } = useDeleteTagFromNoteMutation(
    filePath.fullPath
  );

  const tags = [...(tagsMap?.[filePath.fullPath] ?? [])].sort();

  return (
    <CollapsibleSection
      title="Tags"
      count={isLoading ? undefined : tags.length}
      testId="note-tags"
    >
      {() => (
        <div className="flex flex-wrap items-center gap-1.5 pb-1.5 pl-5 pr-3">
          <Button
            className="flex whitespace-nowrap items-center gap-1.5 bg-zinc-100 dark:bg-zinc-700 px-1.5 py-0.5 rounded-full border border-zinc-200 dark:border-zinc-600 hover:bg-zinc-150 dark:hover:bg-zinc-600 outline-none focus-visible:ring-2 focus-visible:ring-(--accent-color)"
            onPress={() => openEditTagsDialog([filePath.fullPath])}
          >
            <TagPlus height="0.9375rem" width="0.9375rem" /> Edit Tags
          </Button>

          {isLoading ? (
            <span
              role="status"
              style={{ animation: 'bb-fade-in 0.2s ease-out 0.5s both' }}
              className="flex items-center gap-2 text-zinc-500 dark:text-zinc-300"
            >
              <Loader height="0.875rem" width="0.875rem" />
              Loading Tags
            </span>
          ) : (
            <TagChips
              aria-label="Note tags"
              tags={tags}
              onRemove={(tagToDelete) => deleteTagFromNote({ tagToDelete })}
            />
          )}
        </div>
      )}
    </CollapsibleSection>
  );
}
