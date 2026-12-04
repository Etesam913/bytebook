import { useEffect, useState } from 'react';
import { useAtomValue } from 'jotai';
import { Folder } from '@/icons/folder';
import { isFileMaximizedAtom } from '@/atoms';
import { useProjectSettingsQuery } from '@hooks/project-settings';
import { timeSince } from './time-since';
import { Note } from '@/icons/page';
import { Frontmatter } from '@/types';
import { cn } from '@utils/string-formatting';
import {
  FilePath,
  createFolderPath,
  safeDecodeURIComponent,
} from '@utils/path';
import {
  BreadcrumbItem,
  BreadcrumbTrail,
} from '@components/note-renderer/breadcrumb-item';

export function BottomBar({
  frontmatter,
  filePath,
}: {
  frontmatter: Frontmatter;
  filePath: FilePath;
}) {
  const [now, setNow] = useState(() => new Date());
  const isFileMaximized = useAtomValue(isFileMaximizedAtom);
  const {
    data: {
      appearance: { showLastUpdated },
    },
  } = useProjectSettingsQuery();

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const { lastUpdated } = frontmatter;
  const lastUpdatedText = lastUpdated
    ? timeSince(new Date(lastUpdated), now)
    : null;

  const folderSegments = filePath.folder
    .split('/')
    .filter(Boolean)
    .map((segment) => safeDecodeURIComponent(segment));

  return (
    <footer
      className={cn(
        'text-xs ml-[-4.5px] border-t border-gray-200 dark:border-gray-600 py-1.5 pl-2 pr-5 flex items-center gap-4',
        isFileMaximized && 'px-5'
      )}
    >
      <BreadcrumbTrail
        aria-label="Note location"
        className="overflow-x-auto text-zinc-500 dark:text-zinc-300 scrollbar-thin"
      >
        {folderSegments.map((segment, index) => {
          const path = folderSegments.slice(0, index + 1).join('/');
          const folderPath = createFolderPath(path);
          if (!folderPath) {
            return null;
          }

          return (
            <BreadcrumbItem
              key={`folder-segment-${index}`}
              path={folderPath.encodedFolderUrl}
              icon={
                index === 0 ? <Folder width="1rem" height="1rem" /> : undefined
              }
            >
              {segment}
            </BreadcrumbItem>
          );
        })}
        <BreadcrumbItem
          path={filePath.encodedFileUrl}
          icon={
            <Note
              className="pointer-events-none min-w-4 min-h-4"
              height="1rem"
              width="1rem"
            />
          }
          isCurrent
        >
          {safeDecodeURIComponent(filePath.note)}
        </BreadcrumbItem>
      </BreadcrumbTrail>
      {showLastUpdated && lastUpdated && lastUpdatedText && (
        <time
          dateTime={lastUpdated}
          className="text-zinc-500 dark:text-zinc-300 whitespace-nowrap text-ellipsis ml-auto"
        >
          Last Updated: {' ' + lastUpdatedText} ago
        </time>
      )}
    </footer>
  );
}
