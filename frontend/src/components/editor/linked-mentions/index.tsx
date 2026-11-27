import { Virtuoso } from 'react-virtuoso';
import { Link } from 'wouter';
import { Folder } from '@/icons/folder';
import { Loader } from '@/icons/loader';
import { RenderNoteIcon } from '@/icons/render-note-icon';
import {
  type FilePath,
  createFilePath,
  safeDecodeURIComponent,
} from '@utils/path';
import { CollapsibleSection } from '../collapsible-section';
import { useLinkedMentionsQuery } from '../hooks/linked-mentions';
import { TriangleWarning } from '@/icons/triangle-warning';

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
        <Virtuoso
          style={{ height: Math.min(mentions.length * 26, 260) }}
          totalCount={mentions.length}
          data={mentions}
          computeItemKey={(_, mention) => mention}
          itemContent={(_, mention) => {
            const mentionPath = createFilePath(mention);
            if (!mentionPath) {
              return null;
            }
            const folderSegments = mentionPath.folder
              .split('/')
              .filter(Boolean)
              .map((segment) => safeDecodeURIComponent(segment));
            const folderPathLabel = folderSegments.join(' / ');

            return (
              <Link
                to={mentionPath.encodedFileUrl}
                className="group/mention flex w-fit min-w-0 items-center gap-1 py-1 pl-5 pr-3 overflow-hidden rounded-md text-zinc-800 hover:text-(--accent-color) dark:text-zinc-200 outline-hidden focus-visible:ring-2 focus-visible:ring-(--accent-color)"
              >
                {folderPathLabel && (
                  <span className="flex min-w-0 shrink items-center gap-1 text-zinc-500 group-hover/mention:text-(--accent-color) dark:text-zinc-300">
                    <Folder
                      width="0.875rem"
                      height="0.875rem"
                      className="shrink-0"
                    />
                    <span className="truncate whitespace-nowrap">
                      {folderPathLabel}
                    </span>
                    <span className="shrink-0">/</span>
                  </span>
                )}
                <span className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
                  <RenderNoteIcon filePath={mentionPath} size="sm" />
                  <span className="truncate whitespace-nowrap">
                    {safeDecodeURIComponent(mentionPath.note)}
                  </span>
                </span>
              </Link>
            );
          }}
        />
      )}
    </CollapsibleSection>
  );
}
