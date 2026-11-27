import { searchQueries, useSavedSearchesQuery } from '@hooks/search';
import { useQueryClient } from '@tanstack/react-query';
import { useAtomValue, useStore } from 'jotai';
import type { ComponentType } from 'react';
import { activeNoteCommandsAtom } from '@components/editor/atoms';
import { useAllPaths } from '@hooks/all-paths';
import { useRecentItemFromRoute } from '@hooks/routes';
import {
  useNoteExists,
  useOpenInNewWindowMutation,
  usePinPathMutation,
  useRevealInFinderMutation,
} from '@hooks/notes';
import { useProjectSettingsQuery } from '@hooks/project-settings';
import { useFilter } from 'react-aria-components/Autocomplete';
import {
  focusTreeFilterInputAtom,
  isFileMaximizedAtom,
  requestTreeCreateAtom,
  treeFilterQueryAtom,
} from '@/atoms';
import type { IconProps, NoteEditorCommand, PaletteItem } from '@/types';
import { useOpenEditTagsDialog, useOpenSettingsDialog } from '@hooks/dialogs';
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

type CommandDefinition = {
  id: string;
  label: string;
  icon: ComponentType<IconProps>;
  keywords: string;
  shortcut?: string;
  disabledReason?: string | undefined;
  run: () => void;
};

export function usePaletteCommands(query: string) {
  const store = useStore();
  const queryClient = useQueryClient();
  const currentPath = useRecentItemFromRoute();
  const { data: allPaths } = useAllPaths();
  const filePath = currentPath?.type === 'file' ? currentPath : null;
  const noteExists = useNoteExists(filePath);
  const activeNote = useAtomValue(activeNoteCommandsAtom);
  const {
    data: { pinnedNotes },
    isError: settingsUnavailable,
  } = useProjectSettingsQuery();
  const { mutate: openInNewWindow } = useOpenInNewWindowMutation();
  const { mutate: pinPath } = usePinPathMutation();
  const { mutate: revealInFinder } = useRevealInFinderMutation();
  const openEditTags = useOpenEditTagsDialog();
  const savedSearches = useSavedSearchesQuery();
  const openSettings = useOpenSettingsDialog();
  const { contains } = useFilter({ sensitivity: 'base' });

  // Match labels and keywords across command sections, and explain why disabled commands are unavailable.
  function matchingItems(commands: CommandDefinition[]): PaletteItem[] {
    return commands
      .filter((command) =>
        contains(`${command.label} ${command.keywords}`, query)
      )
      .map((command) => ({
        id: command.id,
        label: command.label,
        isDisabled: command.disabledReason !== undefined,
        description: command.disabledReason ?? '',
        shortcut: command.disabledReason ? undefined : command.shortcut,
        action: { kind: 'command', icon: command.icon, run: command.run },
      }));
  }

  function runEditorCommand(command: NoteEditorCommand) {
    // Resolve after the palette closes so an unmounted editor cannot run an action.
    const editor = store.get(activeNoteCommandsAtom);
    if (editor && editor.path === filePath?.fullPath) editor.run(command);
  }

  const items = matchingItems([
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
  ]);

  const isCurrentPathReady =
    currentPath?.type === 'folder'
      ? allPaths?.includes(currentPath.fullPath)
      : noteExists.data === true && !noteExists.isError;
  let currentSection: { label: string; items: PaletteItem[] } | null = null;
  if (currentPath && isCurrentPathReady) {
    const itemType =
      currentPath.type === 'folder'
        ? 'Folder'
        : currentPath.extension === 'md'
          ? 'Note'
          : 'Attachment';
    // Settings store slashless paths, including folder paths.
    const isPinned = pinnedNotes.has(currentPath.servicePath);

    const currentCommands: CommandDefinition[] = [
      {
        id: 'open-in-new-window',
        label: 'Open in New Window',
        icon: ShareRight,
        keywords: 'separate window detach',
        shortcut: '⌥⌘O',
        run: () => openInNewWindow({ path: currentPath }),
      },
      {
        id: 'reveal-in-finder',
        label: 'Reveal in Finder',
        icon: Finder,
        keywords: 'file location disk',
        shortcut: '⌥⌘R',
        run: () => revealInFinder({ path: currentPath }),
      },
      {
        id: 'toggle-pin',
        label: `${isPinned ? 'Unpin' : 'Pin'} ${itemType}`,
        icon: isPinned ? PinTackSlash : PinTack2,
        keywords: 'favorite bookmark',
        shortcut: '⌥⌘P',
        disabledReason: settingsUnavailable
          ? 'Settings unavailable'
          : undefined,
        run: () =>
          pinPath({ paths: [currentPath.servicePath], shouldPin: !isPinned }),
      },
    ];

    if (currentPath.type === 'file') {
      currentCommands.push({
        id: 'edit-tags',
        label: 'Edit Tags…',
        icon: TagPlus,
        keywords: 'labels metadata',
        shortcut: '⇧⌘T',
        run: () => openEditTags([currentPath.fullPath]),
      });
    }

    if (itemType === 'Note') {
      const editor =
        activeNote?.path === currentPath.fullPath ? activeNote : null;
      const editorCommands: (Omit<CommandDefinition, 'id' | 'run'> & {
        id: NoteEditorCommand;
      })[] = [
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
          id: editor?.isTocVisible
            ? 'hide-table-of-contents'
            : 'show-table-of-contents',
          label: editor?.isTocVisible
            ? 'Hide Table of Contents'
            : 'Show Table of Contents',
          icon: Table,
          keywords: 'outline headings toc',
        },
      ];
      currentCommands.push(
        ...editorCommands.map((command) => ({
          ...command,
          disabledReason: editor ? undefined : 'Note is loading…',
          run: () => runEditorCommand(command.id),
        }))
      );
    }

    currentSection = {
      label: `Current ${itemType.toLowerCase()}`,
      items: matchingItems(currentCommands),
    };
  }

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

  return { items, currentSection, savedItems, savedSearches };
}
