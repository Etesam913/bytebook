import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useSetAtom } from 'jotai';
import { $getRoot } from 'lexical';
import { useId, useState } from 'react';
import { isToolbarDisabledAtom } from './atoms';
import { NAME_CHARS, cn } from '@utils/string-formatting';
import { FilePath, createFilePath } from '@utils/path';
import { useRenameFileMutation } from '@hooks/notes';

export function NoteTitle({ filePath }: { filePath: FilePath }) {
  const [editor] = useLexicalComposerContext();
  const [noteTitle, setNoteTitle] = useState(filePath.noteWithoutExtension);
  const [errorText, setErrorText] = useState('');
  const setIsToolbarDisabled = useSetAtom(isToolbarDisabledAtom);
  const { mutateAsync: renameFile } = useRenameFileMutation();
  const errorId = useId();
  const isInvalid = errorText.length > 0;

  return (
    <div className="mt-2 mb-3 flex flex-col">
      <h1 className="sr-only">{noteTitle || 'Untitled Note'}</h1>
      <input
        id="note-title"
        type="text"
        aria-label="Note title"
        aria-invalid={isInvalid || undefined}
        aria-describedby={isInvalid ? errorId : undefined}
        required
        maxLength={50}
        placeholder="Untitled Note"
        value={noteTitle}
        className={cn(
          'outline-none bg-transparent dark:bg-transparent text-3xl mb-1 border-0 px-0 py-0 focus:border-0 focus-visible:ring-2 focus-visible:ring-(--accent-color) rounded-sm font-semibold w-full placeholder:text-zinc-400 dark:placeholder:text-zinc-500',
          isInvalid && 'text-red-600 dark:text-red-500'
        )}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const value = e.target.value;
          const name = value.trim();
          setNoteTitle(value);
          if (!NAME_CHARS.test(name)) {
            setErrorText(
              'Note titles can only contain letters, numbers, spaces, hyphens, and underscores.'
            );
          } else {
            setErrorText('');
          }
        }}
        onFocus={() => setIsToolbarDisabled(true)}
        onBlur={() => {
          setIsToolbarDisabled(false);
          if (noteTitle === filePath.noteWithoutExtension || isInvalid) return;

          const newFilePathString = `${filePath.folder}/${noteTitle}.md`;
          const newFilePath = createFilePath(newFilePathString);
          if (!newFilePath) {
            setErrorText('Invalid file path');
            return;
          }

          void renameFile({
            oldPath: filePath,
            newPath: newFilePath,
          }).catch((error: unknown) => {
            setErrorText(
              error instanceof Error
                ? error.message
                : 'An unknown error occurred'
            );
          });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            // Selects first child of the editor
            editor.update(() => {
              const firstChild = $getRoot().getFirstChild();
              if (firstChild) {
                e.preventDefault();
                firstChild.selectEnd();
              }
            });
          }
        }}
      />
      {isInvalid && (
        <p
          id={errorId}
          role="alert"
          style={{ animation: 'bb-fade-in 0.2s ease-out both' }}
          className="text-red-600 overflow-auto dark:text-red-500 text-xs pointer-events-none select-none"
        >
          {errorText}
        </p>
      )}
    </div>
  );
}
