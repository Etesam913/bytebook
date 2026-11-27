import { useProjectSettingsQuery } from '@hooks/project-settings';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { animate, useReducedMotion } from 'motion/react';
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
import { easingFunctions } from '@/animations';
import type { Frontmatter } from '@/types';
import { SAVE_MARKDOWN_CONTENT } from '../plugins/save';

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
  const reduceMotion = useReducedMotion();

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
          animate(pane.scrollTop, 0, {
            duration: reduceMotion ? 0 : 0.4,
            ease: easingFunctions['ease-out-cubic'],
            onUpdate: (top) => {
              pane.scrollTop = top;
            },
          });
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
