import { useEffect } from 'react';
import { useSetAtom } from 'jotai';
import type { FilePath } from '@utils/path';
import type { Frontmatter } from '@/types';
import { activeNoteCommandsAtom } from '../atoms';
import { useNoteActions } from './note-actions';

export function useNotePaletteCommands({
  filePath,
  frontmatter,
  openFind,
}: {
  filePath: FilePath;
  frontmatter: Frontmatter;
  openFind: () => void;
}) {
  const setCommands = useSetAtom(activeNoteCommandsAtom);
  const { isPinned, isTocVisible, handleAction } = useNoteActions({
    filePath,
    frontmatter,
  });

  useEffect(() => {
    setCommands({
      path: filePath.fullPath,
      isPinned,
      isTocVisible,
      run: (command) => {
        if (command === 'find-in-note') {
          openFind();
          return;
        }
        if (command === 'rename-note') {
          const input = document.getElementById('note-title');
          if (input instanceof HTMLInputElement) {
            input.focus();
            input.select();
          }
          return;
        }
        handleAction(command);
      },
    });
    return () => setCommands(null);
  }, [filePath, isPinned, isTocVisible, handleAction, openFind, setCommands]);
}
