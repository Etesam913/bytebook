import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { mergeRegister } from '@lexical/utils';
import { useQueryClient } from '@tanstack/react-query';
import {
  COMMAND_PRIORITY_EDITOR,
  COMMAND_PRIORITY_LOW,
  type LexicalCommand,
  REDO_COMMAND,
  UNDO_COMMAND,
  createCommand,
} from 'lexical';
import { type Dispatch, type SetStateAction, useEffect, useRef } from 'react';
import { useStore } from 'jotai';
import { toast } from '@utils/toast';
import { writeNoteMarkdown } from '@hooks/note-markdown';
import { DEFAULT_SONNER_OPTIONS } from '@utils/general';
import {
  replaceFrontMatter,
  parseFrontMatter,
} from '../utils/markdown/note-metadata';
import { previousMarkdownAtom } from '../atoms';
import {
  createFilePath,
  type FilePath,
  remapPathThroughRenames,
} from '@utils/path';
import { Frontmatter } from '@/types';
import { $exportNoteMarkdown } from '../utils/markdown/document';
import { tagQueries } from '@hooks/tags';
import { useRenameEvents } from '@hooks/events';

type SaveMarkdownContentPayload =
  | undefined
  | {
      newFrontmatter?: Frontmatter;
    };

export const SAVE_MARKDOWN_CONTENT: LexicalCommand<SaveMarkdownContentPayload> =
  createCommand('SAVE_MARKDOWN_CONTENT');

export function SavePlugin({
  filePath,
  setFrontmatter,
}: {
  filePath: FilePath;
  setFrontmatter: Dispatch<SetStateAction<Frontmatter>>;
}) {
  const store = useStore();
  const [editor] = useLexicalComposerContext();
  const queryClient = useQueryClient();
  const filePathRef = useRef(filePath);

  // A renamed note remounts the editor. Its last edits belong to the new name, not a recreated old file.
  // Moves are left alone: the backend rewrites the links of a moved note at the same time.
  useRenameEvents(({ renames, isFolder }) => {
    const renamedPath = remapPathThroughRenames({
      path: filePathRef.current.fullPath,
      renames,
      isFolder,
    });
    const renamedFile = renamedPath ? createFilePath(renamedPath) : null;
    if (renamedFile?.folder === filePathRef.current.folder) {
      filePathRef.current = renamedFile;
    }
  });

  // Register a command to save markdown content
  // This effect runs once when the component mounts and sets up the command
  // The command converts the editor content to markdown, updates frontmatter,
  // updates state, and saves the note to the backend
  useEffect(() => {
    return mergeRegister(
      editor.registerCommand<SaveMarkdownContentPayload>(
        SAVE_MARKDOWN_CONTENT,
        (payload) => {
          const filePath = filePathRef.current;
          const markdown = $exportNoteMarkdown(filePath.folder);

          let frontmatterCopy = payload?.newFrontmatter;
          if (!frontmatterCopy) {
            const { frontMatter: existingFrontmatter } = parseFrontMatter(
              store.get(previousMarkdownAtom).markdown
            );
            frontmatterCopy = {
              ...existingFrontmatter,
            };
          }

          const notesTags = queryClient.getQueryData(
            tagQueries.forNotes([filePath.fullPath]).queryKey
          );
          const tags = notesTags?.[filePath.fullPath];
          const timeOfChange = new Date().toISOString();
          frontmatterCopy.folder = filePath.folder;
          frontmatterCopy.note = filePath.noteWithoutExtension;
          frontmatterCopy.lastUpdated = timeOfChange;
          if (!frontmatterCopy.createdDate) {
            frontmatterCopy.createdDate = timeOfChange;
          }
          if (tags !== undefined) {
            frontmatterCopy.tags = tags;
          }

          const markdownWithFrontmatter = replaceFrontMatter(
            markdown,
            frontmatterCopy
          );

          setFrontmatter(frontmatterCopy);
          const savedHash = writeNoteMarkdown(
            filePath,
            markdownWithFrontmatter
          );
          void savedHash.catch((error: unknown) => {
            toast.error(
              `Failed to save note: ${String(error)}`,
              DEFAULT_SONNER_OPTIONS
            );
          });

          store.set(previousMarkdownAtom, {
            markdown: markdownWithFrontmatter,
            savedHash,
          });

          return true;
        },
        COMMAND_PRIORITY_EDITOR
      ),
      ...[UNDO_COMMAND, REDO_COMMAND].map((command) =>
        editor.registerCommand(
          command,
          () => {
            // Defer to the microtask queue so save runs after the history state is committed.
            queueMicrotask(() => {
              editor.update(
                () => {
                  // An undo or redo that re-adds an image must update its markdown.
                  editor.dispatchCommand(SAVE_MARKDOWN_CONTENT, undefined);
                },
                { tag: 'note:write-from-external' }
              );
            });
            return false;
          },
          COMMAND_PRIORITY_LOW
        )
      )
    );
  }, [editor, setFrontmatter, queryClient, store]);

  return null;
}
