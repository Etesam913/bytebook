import { Virtuoso } from 'react-virtuoso';
import { Link } from 'wouter';
import { Folder } from '@/icons/folder';
import { RenderNoteIcon } from '@/icons/render-note-icon';
import { createFilePath, safeDecodeURIComponent } from '@utils/path';

export function LinkedMentionsList({ mentions }: { mentions: string[] }) {
  return (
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
  );
}
