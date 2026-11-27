import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { AnimatePresence, motion } from 'motion/react';
import { useSetAtom } from 'jotai';
import { $getRoot } from 'lexical';
import { useId, useState } from 'react';
import { isToolbarDisabledAtom } from './atoms';
import { NAME_CHARS, cn } from '@utils/string-formatting';
import { FilePath, createFilePath } from '@utils/path';
import { useRenameFileMutation } from '@hooks/notes';
import { AppTextField } from '@components/input';

export function NoteTitle({ filePath }: { filePath: FilePath }) {
  const [editor] = useLexicalComposerContext();
  const [noteTitle, setNoteTitle] = useState(filePath.noteWithoutExtension);
  const [errorText, setErrorText] = useState('');
  const setIsToolbarDisabled = useSetAtom(isToolbarDisabledAtom);
  const { mutateAsync: renameFile } = useRenameFileMutation();
  const errorId = useId();

  return (
    <div className="mt-2 mb-3 flex flex-col">
      <h1 className="sr-only">{noteTitle || 'Untitled Note'}</h1>
      <AppTextField
        aria-label="Note title"
        inputClassName={cn(
          'bg-transparent dark:bg-transparent text-3xl mb-1 border-0 px-0 py-0 focus:border-0 focus-visible:ring-2 focus-visible:ring-(--accent-color) rounded-sm font-semibold w-full',
          errorText.length > 0 && 'text-red-600 dark:text-red-500'
        )}
        id="note-title"
        inputAttrs={{ onClick: (e) => e.stopPropagation() }}
        value={noteTitle}
        isInvalid={errorText.length > 0}
        // Error stays outside AppTextField so it can animate its height.
        {...(errorText.length > 0 && { 'aria-describedby': errorId })}
        onChange={(value) => {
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
        placeholder="Untitled Note"
        onFocus={() => setIsToolbarDisabled(true)}
        onBlur={() => {
          setIsToolbarDisabled(false);
          if (
            noteTitle === filePath.noteWithoutExtension ||
            errorText.length > 0
          )
            return;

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
        maxLength={50}
        isRequired
      />
      <AnimatePresence>
        {errorText.length > 0 && (
          <motion.p
            id={errorId}
            role="alert"
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{
              height: 0,
              opacity: 0,
              transition: { opacity: { duration: 0.2 } },
            }}
            transition={{ type: 'spring', damping: 12, stiffness: 130 }}
            className="text-red-600 overflow-auto dark:text-red-500 text-xs pointer-events-none select-none"
          >
            {errorText}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
