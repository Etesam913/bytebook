import { useSetAtom } from 'jotai';
import { requestTreeCreateAtom } from '@/atoms';
import {
  FILE_TREE_CREATE_FOLDER,
  FILE_TREE_CREATE_NOTE,
  NOTE_EDIT_TAGS,
  NOTE_MOVE_TO_TRASH,
  NOTE_OPEN_IN_NEW_WINDOW,
  NOTE_REVEAL_IN_FINDER,
  NOTE_TOGGLE_PIN,
} from '@bindings/util/event-names';
import { useOpenEditTagsDialog } from '@hooks/dialogs';
import { useCurrentWindowWailsEvent } from '@hooks/events';
import {
  useMoveToTrashMutation,
  useOpenInNewWindowMutation,
  usePinPathMutation,
  useRevealInFinderMutation,
} from '@hooks/notes';
import { useProjectSettingsQuery } from '@hooks/project-settings';
import { useRecentItemFromRoute } from '@hooks/routes';
import { stripTrailingSlash } from '@utils/path';

// Handles the native File menu's New Note and New Folder items.
export function useFileMenuEvents(): void {
  const requestTreeCreate = useSetAtom(requestTreeCreateAtom);

  useCurrentWindowWailsEvent(FILE_TREE_CREATE_NOTE, () => {
    requestTreeCreate('file');
  });

  useCurrentWindowWailsEvent(FILE_TREE_CREATE_FOLDER, () => {
    requestTreeCreate('folder');
  });
}

// Runs the native Note menu's actions against the note or folder in the current route.
export function useNoteMenuEvents(): void {
  const item = useRecentItemFromRoute();
  const {
    data: { pinnedNotes },
  } = useProjectSettingsQuery();
  const { mutate: openInNewWindow } = useOpenInNewWindowMutation();
  const { mutate: revealInFinder } = useRevealInFinderMutation();
  const { mutate: pinPath } = usePinPathMutation();
  const { mutate: moveToTrash } = useMoveToTrashMutation();
  const openEditTagsDialog = useOpenEditTagsDialog();

  useCurrentWindowWailsEvent(NOTE_OPEN_IN_NEW_WINDOW, () => {
    if (item) openInNewWindow({ path: item });
  });

  useCurrentWindowWailsEvent(NOTE_REVEAL_IN_FINDER, () => {
    if (item) revealInFinder({ path: item });
  });

  useCurrentWindowWailsEvent(NOTE_TOGGLE_PIN, () => {
    if (!item) return;
    // pinnedNotes stores slashless paths.
    const isPinned = pinnedNotes.has(stripTrailingSlash(item.fullPath));
    pinPath({ paths: [item.fullPath], shouldPin: !isPinned });
  });

  useCurrentWindowWailsEvent(NOTE_EDIT_TAGS, () => {
    if (item?.type === 'file') openEditTagsDialog([item.fullPath]);
  });

  useCurrentWindowWailsEvent(NOTE_MOVE_TO_TRASH, () => {
    if (item) moveToTrash({ paths: [item.fullPath] });
  });
}
