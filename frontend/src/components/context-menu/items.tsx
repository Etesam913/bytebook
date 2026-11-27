import type { ReactNode } from 'react';
import { navigate } from 'wouter/use-browser-location';
import {
  useMoveToTrashMutation,
  useOpenInNewWindowMutation,
  usePinPathMutation,
  useRevealInFinderMutation,
} from '@hooks/notes';
import { useOpenEditTagsDialog } from '@hooks/dialogs';
import { ShareRight } from '@/icons/share-right';
import { Finder } from '@/icons/finder';
import { FolderOpen } from '@/icons/folder-open';
import { PinTack2 } from '@/icons/pin-tack-2';
import { PinTackSlash } from '@/icons/pin-tack-slash';
import { TagPlus } from '@/icons/tag-plus';
import { Trash } from '@/icons/trash';
import { FilePen } from '@/icons/file-pen';
import type { DropdownItem } from '@/types';
import type { FilePath, FolderPath } from '@utils/path';

export const ICON_PROPS = { height: '1.0625rem', width: '1.0625rem' } as const;
type FileOrFolderPath = FilePath | FolderPath;

export function MenuItemLabel({
  icon,
  children,
  shortcut,
}: {
  icon: ReactNode;
  children: ReactNode;
  shortcut?: string;
}) {
  return (
    <span className="flex w-full items-center gap-1.5">
      {icon}
      <span>{children}</span>
      {shortcut && (
        <kbd className="ml-auto font-sans pl-4 text-xs text-zinc-500 dark:text-zinc-400 in-data-focused:text-white/75 dark:in-data-focused:text-white/75">
          {shortcut}
        </kbd>
      )}
    </span>
  );
}

/**
 * Returns factories for the context-menu items that are reused across the app
 * (reveal in Finder, pin/unpin, move to trash, rename, edit tags). Each factory
 * returns a single `DropdownItem`; consumers spread or conditionally include
 * the result inside the `items` array passed to `setContextMenuData`.
 */
export function useContextMenuItems() {
  const { mutate: openInNewWindow } = useOpenInNewWindowMutation();
  const { mutate: revealInFinder } = useRevealInFinderMutation();
  const { mutate: pinPath } = usePinPathMutation();
  const { mutate: moveToTrash } = useMoveToTrashMutation();
  const openEditTagsDialog = useOpenEditTagsDialog();

  return {
    openInNewWindow: ({ path }: { path: FileOrFolderPath }): DropdownItem => ({
      value: 'open-in-new-window',
      textValue: 'Open in New Window',
      label: (
        <MenuItemLabel icon={<ShareRight {...ICON_PROPS} />} shortcut="⌥⌘O">
          Open in New Window
        </MenuItemLabel>
      ),
      onChange: () => openInNewWindow({ path }),
    }),
    revealInFinder: ({ path }: { path: FileOrFolderPath }): DropdownItem => ({
      value: 'reveal-in-finder',
      textValue: 'Reveal in Finder',
      label: (
        <MenuItemLabel icon={<Finder {...ICON_PROPS} />} shortcut="⌥⌘R">
          Reveal in Finder
        </MenuItemLabel>
      ),
      onChange: () => revealInFinder({ path }),
    }),
    openInFiles: ({ path }: { path: FilePath }): DropdownItem => ({
      value: 'open-in-files',
      textValue: 'Open in Files',
      label: (
        <MenuItemLabel icon={<FolderOpen {...ICON_PROPS} />}>
          Open in Files
        </MenuItemLabel>
      ),
      onChange: () => navigate(path.encodedFileUrl),
    }),
    pin: ({
      paths,
      shouldPin,
      kind,
    }: {
      paths: string[];
      shouldPin: boolean;
      kind: 'note' | 'folder';
    }): DropdownItem => {
      const isPlural = paths.length > 1;
      const noun =
        kind === 'note'
          ? isPlural
            ? 'Notes'
            : 'Note'
          : isPlural
            ? 'Folders'
            : 'Folder';
      const verb = shouldPin ? 'Pin' : 'Unpin';
      const icon = shouldPin ? (
        <PinTack2 {...ICON_PROPS} />
      ) : (
        <PinTackSlash {...ICON_PROPS} />
      );
      return {
        value: shouldPin ? `pin-${kind}` : `unpin-${kind}`,
        textValue: `${verb} ${noun}`,
        label: (
          <MenuItemLabel icon={icon} shortcut="⌥⌘P">
            {verb} {noun}
          </MenuItemLabel>
        ),
        onChange: () => {
          pinPath({ paths, shouldPin });
        },
      };
    },

    moveToTrash: ({ paths }: { paths: string[] }): DropdownItem => ({
      value: 'move-to-trash',
      textValue: 'Move to Trash',
      label: (
        <MenuItemLabel icon={<Trash {...ICON_PROPS} />}>
          Move to Trash
        </MenuItemLabel>
      ),
      onChange: () => moveToTrash({ paths }),
    }),

    rename: ({ onRename }: { onRename: () => void }): DropdownItem => ({
      value: 'rename',
      textValue: 'Rename',
      label: (
        <MenuItemLabel icon={<FilePen {...ICON_PROPS} />}>Rename</MenuItemLabel>
      ),
      onChange: onRename,
    }),

    editTags: ({ filePaths }: { filePaths: string[] }): DropdownItem => ({
      value: 'edit-tags',
      textValue: 'Edit Tags',
      label: (
        <MenuItemLabel icon={<TagPlus {...ICON_PROPS} />} shortcut="⇧⌘T">
          Edit Tags
        </MenuItemLabel>
      ),
      onChange: () => openEditTagsDialog(filePaths),
    }),
  };
}
