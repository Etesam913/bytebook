import { searchQueries } from '@hooks/search';
import { useQueryClient } from '@tanstack/react-query';
import { useSavedSearchesQuery } from '@hooks/search';
import { treeFilterQueryAtom } from '@/atoms';
import { useAtomValue, useStore } from 'jotai';
import { activeNoteCommandsAtom } from '@components/editor/atoms';
import { useFilePathFromRoute } from '@hooks/routes';
import {
  useNoteExists,
  useOpenInNewWindowMutation,
  useRevealInFinderMutation,
} from '@hooks/notes';
import { useFilter } from 'react-aria-components/Autocomplete';
import {
  focusTreeFilterInputAtom,
  isFileMaximizedAtom,
  requestTreeCreateAtom,
} from '@/atoms';
import type { NotePaletteCommand, PaletteItem } from '@/types';
import { useOpenSettingsDialog } from '@hooks/dialogs';
import { Blog } from '@/icons/blog';
import { BookBookmark } from '@/icons/book-bookmark';
import { CircleArrowLeft } from '@/icons/circle-arrow-left';
import { CircleArrowRight } from '@/icons/circle-arrow-right';
import { FilePen } from '@/icons/file-pen';
import { Finder } from '@/icons/finder';
import { FolderPen } from '@/icons/folder-pen';
import { Gear } from '@/icons/gear';
import { Magnifier } from '@/icons/magnifier';
import { PinTack2 } from '@/icons/pin-tack-2';
import { PinTackSlash } from '@/icons/pin-tack-slash';
import { SearchContent2 } from '@/icons/search-content-2';
import { ShareRight } from '@/icons/share-right';
import { SidebarRightCollapse } from '@/icons/sidebar-right-collapse';
import { Table } from '@/icons/table';
import { TagPlus } from '@/icons/tag-plus';

export function usePaletteCommands(query: string) {
  const store = useStore();
  const queryClient = useQueryClient();
  const filePath = useFilePathFromRoute();
  const noteExists = useNoteExists(filePath);
  const activeNote = useAtomValue(activeNoteCommandsAtom);
  const { mutate: openInNewWindow } = useOpenInNewWindowMutation();
  const { mutate: revealInFinder } = useRevealInFinderMutation();
  const isFileReady =
    !!filePath && noteExists.data === true && !noteExists.isError;
  const isNoteReady = isFileReady && activeNote?.path === filePath.fullPath;
  const savedSearches = useSavedSearchesQuery();
  const openSettings = useOpenSettingsDialog();
  const { contains } = useFilter({ sensitivity: 'base' });
  const commands = [
    {
      id: 'new-note',
      label: 'New Note',
      icon: Blog,
      keywords: 'create markdown',
      shortcut: '⌘N',
      run: () => store.set(requestTreeCreateAtom, 'file'),
    },
    {
      id: 'new-folder',
      label: 'New Folder',
      icon: FolderPen,
      keywords: 'create directory',
      shortcut: '⌥⌘N',
      run: () => store.set(requestTreeCreateAtom, 'folder'),
    },
    {
      id: 'open-settings',
      label: 'Open Settings',
      icon: Gear,
      keywords: 'preferences appearance',
      shortcut: '⌘,',
      run: openSettings,
    },
    {
      id: 'toggle-sidebar',
      label: 'Toggle Sidebar',
      icon: SidebarRightCollapse,
      keywords: 'focus maximize',
      shortcut: '⌘S',
      run: () => store.set(isFileMaximizedAtom, (value) => !value),
    },
    {
      id: 'search-all-notes',
      label: 'Search All Notes',
      icon: SearchContent2,
      keywords: 'find content filter',
      shortcut: '⇧⌘F',
      run: () => {
        store.set(isFileMaximizedAtom, false);
        store.set(focusTreeFilterInputAtom);
      },
    },
    {
      id: 'go-back',
      label: 'Go Back',
      icon: CircleArrowLeft,
      keywords: 'history previous',
      shortcut: '⌘[',
      run: () => window.history.back(),
    },
    {
      id: 'go-forward',
      label: 'Go Forward',
      icon: CircleArrowRight,
      keywords: 'history next',
      shortcut: '⌘]',
      run: () => window.history.forward(),
    },
  ];
  const items: PaletteItem[] = commands
    .filter((command) =>
      contains(`${command.label} ${command.keywords}`, query)
    )
    .map((command) => ({
      id: command.id,
      label: command.label,
      description: command.shortcut,
      action: { kind: 'command', icon: command.icon, run: command.run },
    }));
  const noteCommands: NotePaletteCommand[] = [
    {
      id: 'open-in-new-window',
      label: 'Open in New Window',
      icon: ShareRight,
      keywords: 'separate window detach',
      shortcut: '⌥⌘O',
    },
    {
      id: 'find-in-note',
      label: 'Find in Note',
      icon: Magnifier,
      keywords: 'search text content',
      shortcut: '⌘F',
    },
    {
      id: 'rename-note',
      label: 'Rename Note…',
      icon: FilePen,
      keywords: 'title name',
    },
    {
      id: 'edit-tags',
      label: 'Edit Tags…',
      icon: TagPlus,
      keywords: 'labels metadata',
      shortcut: '⇧⌘T',
    },
    {
      id: isNoteReady && activeNote.isPinned ? 'unpin-note' : 'pin-note',
      label: isNoteReady && activeNote.isPinned ? 'Unpin Note' : 'Pin Note',
      icon: isNoteReady && activeNote.isPinned ? PinTackSlash : PinTack2,
      keywords: 'favorite bookmark',
      shortcut: '⌥⌘P',
    },
    {
      id:
        isNoteReady && activeNote.isTocVisible
          ? 'hide-table-of-contents'
          : 'show-table-of-contents',
      label:
        isNoteReady && activeNote.isTocVisible
          ? 'Hide Table of Contents'
          : 'Show Table of Contents',
      icon: Table,
      keywords: 'outline headings toc',
    },
    {
      id: 'reveal-in-finder',
      label: 'Reveal in Finder',
      icon: Finder,
      keywords: 'file location disk',
      shortcut: '⌥⌘R',
    },
  ];
  const noteItems: PaletteItem[] = noteCommands
    .filter((command) =>
      contains(`${command.label} ${command.keywords}`, query)
    )
    .map((command) => {
      const isFileCommand =
        command.id === 'reveal-in-finder' ||
        command.id === 'open-in-new-window';
      const isEnabled = isFileCommand ? isFileReady : isNoteReady;
      return {
        id: command.id,
        label: command.label,
        isDisabled: !isEnabled,
        description: isEnabled
          ? (command.shortcut ?? '')
          : isFileCommand
            ? 'Open a note or attachment first'
            : filePath?.extension === 'md'
              ? 'Note is loading…'
              : 'Open a note first',
        action: {
          kind: 'command',
          icon: command.icon,
          run: () => {
            if (!isEnabled) return;
            if (isFileCommand && filePath) {
              if (command.id === 'open-in-new-window') {
                openInNewWindow({ path: filePath });
              } else {
                revealInFinder({ path: filePath });
              }
              return;
            }
            // Resolve after the palette closes so an unmounted editor cannot run an action.
            const current = store.get(activeNoteCommandsAtom);
            if (current?.path === filePath?.fullPath) current?.run(command.id);
          },
        },
      };
    });
  const savedItems: PaletteItem[] = (savedSearches.data ?? [])
    .filter((search) => contains(`${search.name} ${search.query}`, query))
    .map((search) => ({
      id: `saved-search:${search.name}`,
      label: `Open saved search: ${search.name}`,
      description: search.query,
      action: {
        kind: 'command',
        icon: BookBookmark,
        run: () => {
          // Resolve at activation so updates or deletions cannot run stale queries.
          const current = queryClient
            .getQueryData(searchQueries.savedSearches().queryKey)
            ?.find((item) => item.name === search.name);
          if (!current) return;
          store.set(treeFilterQueryAtom, current.query);
          store.set(isFileMaximizedAtom, false);
          store.set(focusTreeFilterInputAtom);
        },
      },
    }));
  return { items, noteItems, savedItems, savedSearches };
}
