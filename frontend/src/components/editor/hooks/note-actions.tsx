import { useProjectSettingsQuery } from '@hooks/project-settings';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import type { Key } from 'react-aria-components';
import {
  useMoveToTrashMutation,
  useOpenInNewWindowMutation,
  usePinPathMutation,
  useRevealInFinderMutation,
} from '@hooks/notes';
import { useOpenEditTagsDialog } from '@hooks/dialogs';
import type { FilePath } from '@utils/path';
import { isTableOfContentsVisible } from '@utils/project-settings';
import type { Frontmatter } from '@/types';
import { SAVE_MARKDOWN_CONTENT } from '../plugins/save';

function scrollElementToTop(pane: HTMLElement) {
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const startTop = pane.scrollTop;
  if (
    reduceMotion ||
    startTop <= 0 ||
    typeof requestAnimationFrame !== 'function'
  ) {
    pane.scrollTop = 0;
    return;
  }

  const durationMs = 400;
  const startTime = performance.now();
  const step = (now: number) => {
    const progress = Math.min((now - startTime) / durationMs, 1);
    const eased = 1 - (1 - progress) ** 3;
    pane.scrollTop = startTop * (1 - eased);
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}

// Keep note menu and palette actions on the same persistence and dialog paths.
export function useNoteActions({
  filePath,
  frontmatter,
}: {
  filePath: FilePath;
  frontmatter: Frontmatter;
}) {
  const projectSettings = useProjectSettingsQuery().data;
  const isPinned = projectSettings.pinnedNotes.has(filePath.fullPath);
  const [editor] = useLexicalComposerContext();

  const { mutate: pinPath } = usePinPathMutation();
  const { mutate: moveToTrash } = useMoveToTrashMutation();
  const { mutate: openInNewWindow } = useOpenInNewWindowMutation();
  const { mutate: revealInFinder } = useRevealInFinderMutation();
  const openEditTagsDialog = useOpenEditTagsDialog();

  const isTocVisible = isTableOfContentsVisible({
    frontmatter,
    projectSettings,
  });

  function handleAction(key: Key) {
    switch (key) {
      case 'pin-note':
      case 'unpin-note': {
        pinPath({
          paths: [filePath.fullPath],
          shouldPin: key === 'pin-note',
        });
        break;
      }
      case 'show-table-of-contents':
      case 'hide-table-of-contents': {
        const copyOfFrontmatter = { ...frontmatter };
        copyOfFrontmatter.showTableOfContents =
          key === 'show-table-of-contents' ? 'true' : 'false';

        editor.update(() => {
          editor.dispatchCommand(SAVE_MARKDOWN_CONTENT, {
            newFrontmatter: copyOfFrontmatter,
          });
        });

        // The outline opens above the text, so bring the top of the note into view.
        if (key === 'show-table-of-contents') {
          const pane = editor
            .getRootElement()
            ?.closest<HTMLElement>('#note-editor-pane');
          if (!pane) break;
          // WebKit drops a native smooth scroll once the outline shifts the layout.
          scrollElementToTop(pane);
        }
        break;
      }
      case 'open-in-new-window': {
        openInNewWindow({ path: filePath });
        break;
      }
      case 'reveal-in-finder': {
        revealInFinder({ path: filePath });
        break;
      }
      case 'edit-tags': {
        openEditTagsDialog([filePath.fullPath]);
        break;
      }
      case 'move-to-trash': {
        moveToTrash({ paths: [filePath.fullPath] });
        break;
      }
    }
  }

  return { isPinned, isTocVisible, handleAction };
}
