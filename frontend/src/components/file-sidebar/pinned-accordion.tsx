import { useProjectSettingsQuery } from '@hooks/project-settings';
import { useAllPaths } from '@hooks/all-paths';
import { useSetAtom } from 'jotai';
import { contextMenuDataAtom } from '@/atoms';
import { PinTack2 } from '@/icons/pin-tack-2';
import { Folder as FolderIcon } from '@/icons/folder';
import { RenderNoteIcon } from '@/icons/render-note-icon';
import { AccordionItem } from '@components/accordion/accordion-item';
import { SidebarList } from '@components/file-sidebar/sidebar-list';
import {
  createFilePath,
  createFolderPath,
  type FileOrFolderPath,
} from '@utils/path';
import { SidebarAccordionPanel } from './sidebar-accordion-panel';
import { useContextMenuItems } from '@components/context-menu/items';
import { isContextMenuKey } from '@utils/mouse';

export function PinnedAccordion() {
  const {
    data: { pinnedNotes },
  } = useProjectSettingsQuery();
  const { data: allPaths } = useAllPaths();
  const folderPaths = new Set(allPaths?.filter((path) => path.endsWith('/')));

  const pinnedItems = [...pinnedNotes].reduce<FileOrFolderPath[]>(
    (acc, path) => {
      // Settings omit the folder marker, so resolve folders from the tree snapshot.
      const folderPath = createFolderPath(path);
      if (
        folderPath &&
        (path.endsWith('/') || folderPaths.has(folderPath.fullPath))
      ) {
        acc.push(folderPath);
        return acc;
      }

      const filePath = createFilePath(path);
      if (filePath) {
        acc.push(filePath);
        return acc;
      }

      if (folderPath) {
        acc.push(folderPath);
      }

      return acc;
    },
    []
  );

  const setContextMenuData = useSetAtom(contextMenuDataAtom);
  const { pin } = useContextMenuItems();

  return (
    <SidebarAccordionPanel
      panelKey="pinned"
      trigger={{
        'data-testid': 'pinned-accordion',
        icon: (
          <PinTack2
            className="will-change-transform"
            width="1.25rem"
            height="1.25rem"
          />
        ),
        title: `Pinned (${pinnedItems.length})`,
      }}
    >
      <SidebarList<FileOrFolderPath>
        contentType="pinned-note"
        data={pinnedItems}
        dataItemToKey={(pinnedItem) => pinnedItem.fullPath}
        dataItemToSelectionRangeEntry={(pinnedItem) => pinnedItem.fullPath}
        emptyElement={
          <p className="pl-2 text-zinc-500 dark:text-zinc-300 text-xs py-2">
            No pinned items. Right click a note or folder to open the context
            menu and pin it.
          </p>
        }
        renderItem={({ dataItem: pinnedItem }) => {
          const itemName =
            pinnedItem.type === 'folder' ? pinnedItem.folder : pinnedItem.note;
          const destinationUrl =
            pinnedItem.type === 'folder'
              ? pinnedItem.encodedFolderUrl
              : pinnedItem.encodedFileUrl;

          const openPinnedContextMenu = (x: number, y: number) => {
            setContextMenuData({
              x,
              y,
              isShowing: true,
              targetId: null,
              items: [
                pin({
                  paths: [pinnedItem.fullPath],
                  shouldPin: false,
                  kind: pinnedItem.type === 'folder' ? 'folder' : 'note',
                }),
              ],
            });
          };

          return (
            <AccordionItem
              onContextMenu={(e) => {
                e.preventDefault();
                openPinnedContextMenu(e.clientX, e.clientY);
              }}
              onKeyDown={(e) => {
                if (!isContextMenuKey(e)) return;
                e.preventDefault();
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                openPinnedContextMenu(rect.left, rect.bottom);
              }}
              key={pinnedItem.fullPath}
              to={destinationUrl}
              itemName={itemName}
              tooltipContent={pinnedItem.fullPath}
              icon={
                pinnedItem.type === 'folder' ? (
                  <FolderIcon
                    className="min-w-4 min-h-4 will-change-transform"
                    height="1rem"
                    width="1rem"
                    strokeWidth={1.75}
                  />
                ) : (
                  <RenderNoteIcon
                    filePath={pinnedItem}
                    size="sm"
                    className="will-change-transform"
                  />
                )
              }
            />
          );
        }}
      />
    </SidebarAccordionPanel>
  );
}
