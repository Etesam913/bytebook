import { lazy, Suspense } from 'react';
import { Loader } from '@/icons/loader';
import type { FilePath } from '@utils/path';
import { CollapsibleSection } from '../collapsible-section';
import { useLinkedMentionsQuery } from '../hooks/linked-mentions';
import { TriangleWarning } from '@/icons/triangle-warning';

const LinkedMentionsList = lazy(() =>
  import('./mentions-list').then((module) => ({
    default: module.LinkedMentionsList,
  }))
);

export function LinkedMentions({ filePath }: { filePath: FilePath }) {
  const { data, isLoading, isError } = useLinkedMentionsQuery(filePath);
  const mentions = data ?? [];

  return (
    <CollapsibleSection
      title="Linked mentions"
      count={isLoading ? undefined : mentions.length}
    >
      {isError && (
        <p
          role="alert"
          className="flex items-center gap-1.5 py-1 pl-5 text-red-500 dark:text-red-400"
        >
          <TriangleWarning width="0.875rem" height="0.875rem" />
          Failed to load linked mentions
        </p>
      )}

      {isLoading ? (
        <div
          role="status"
          className="flex items-center gap-2 py-1 pl-5 text-zinc-500 dark:text-zinc-300"
        >
          <Loader width="0.875rem" height="0.875rem" /> Loading
        </div>
      ) : mentions.length === 0 ? (
        <div className="py-1 pl-5 gap-1.5 flex flex-col text-zinc-500 dark:text-zinc-300">
          <p>Notes that link to this note are shown here.</p>
          <p>
            Use the &quot;@&quot; symbol in a note to link to a different note.
          </p>
        </div>
      ) : (
        <Suspense fallback={null}>
          <LinkedMentionsList mentions={mentions} />
        </Suspense>
      )}
    </CollapsibleSection>
  );
}
