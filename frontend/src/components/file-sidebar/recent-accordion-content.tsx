import { useAtomValue } from 'jotai';
import { useRef } from 'react';
import { mostRecentItemsAtom } from '@/atoms';
import { AccordionItem } from '@components/accordion/accordion-item';
import { Folder as FolderIcon } from '@/icons/folder';
import { usePreventBoundaryOverscrollFlicker } from '@hooks/scroll';

export function RecentAccordionContent() {
  const mostRecentItems = useAtomValue(mostRecentItemsAtom);
  const listRef = useRef<HTMLUListElement | null>(null);
  usePreventBoundaryOverscrollFlicker({ scrollElementRef: listRef });

  return (
    <>
      <ul
        ref={listRef}
        hidden={mostRecentItems.length === 0}
        className="pl-1 overflow-y-auto grow basis-0 min-h-0"
      >
        {mostRecentItems.map((recentItem) => (
          <li key={recentItem.fullPath} className="w-full min-w-0">
            <AccordionItem
              tooltipContent={recentItem.fullPath}
              to={
                recentItem.type === 'folder'
                  ? recentItem.encodedFolderUrl
                  : recentItem.encodedFileUrl
              }
              itemName={
                recentItem.type === 'folder'
                  ? recentItem.folder
                  : recentItem.note
              }
              icon={
                recentItem.type === 'folder' ? (
                  <FolderIcon
                    className="min-w-4 min-h-4 will-change-transform"
                    height="1rem"
                    width="1rem"
                    strokeWidth={1.75}
                  />
                ) : undefined
              }
            />
          </li>
        ))}
      </ul>
      {mostRecentItems.length === 0 && (
        <p className="pl-3 py-2 text-left text-zinc-500 dark:text-zinc-300 text-xs">
          Visit a note or folder to see it here
        </p>
      )}
    </>
  );
}
