import { type Dispatch, type SetStateAction, useEffect, useRef } from 'react';
import { useStore } from 'jotai/react';
import type { LexicalEditor } from 'lexical';
import { toast } from '@utils/toast';
import { previousMarkdownAtom } from '@components/editor/atoms';
import { useWailsEvent } from './events';
import { readNoteMarkdown } from './note-markdown';
import { FILE_WRITE } from '@bindings/util/event-names';
import type { FileWriteEventData } from '@bindings/util/models';
import { $importNoteMarkdown } from '@components/editor/utils/markdown/document';
import { parseFrontMatter } from '@components/editor/utils/markdown/note-metadata';
import type { Frontmatter } from '@/types';
import { createFilePath, type FilePath } from '@utils/path';
import { DEFAULT_SONNER_OPTIONS } from '@utils/general';

export function useNoteWriteEvent({
  filePath,
  editor,
  setFrontmatter,
  flushAutosave,
}: {
  filePath: FilePath;
  editor: LexicalEditor;
  flushAutosave: () => void;
  setFrontmatter: Dispatch<SetStateAction<Frontmatter>>;
}) {
  const store = useStore();
  const revision = useRef(0);

  useEffect(
    () => () => {
      revision.current++;
    },
    [editor]
  );

  async function reconcileWrite(change: FileWriteEventData) {
    const currentRevision = ++revision.current;
    const previous = store.get(previousMarkdownAtom);
    if (!change.contentHash && change.markdown === previous.markdown) return;

    try {
      if (
        change.contentHash &&
        previous.savedHash &&
        change.contentHash === (await previous.savedHash.catch(() => undefined))
      )
        return;
      if (currentRevision !== revision.current) return;

      // An older save's notification can arrive after newer typing. Confirm the
      // current disk version before replacing the selection and undoable text.
      const markdown = await readNoteMarkdown(filePath.fullPath);
      if (
        currentRevision !== revision.current ||
        store.get(previousMarkdownAtom) !== previous ||
        markdown === previous.markdown
      )
        return;

      // Typing during the debounce or disk read belongs to the next save.
      // Flushing publishes its snapshot before an external import can erase it.
      flushAutosave();
      if (store.get(previousMarkdownAtom) !== previous) return;

      const { content, frontMatter } = parseFrontMatter(markdown);
      editor.update(
        () => {
          $importNoteMarkdown(content, filePath.folder);
        },
        { tag: 'note:write-from-external' }
      );

      store.set(previousMarkdownAtom, { markdown });
      setFrontmatter(frontMatter);
    } catch (error) {
      if (currentRevision === revision.current) {
        toast.error(
          `Failed to reload note: ${String(error)}`,
          DEFAULT_SONNER_OPTIONS
        );
      }
    }
  }

  useWailsEvent(FILE_WRITE, ({ data }) => {
    const change = data.find(
      (item) => createFilePath(item.filePath)?.fullPath === filePath.fullPath
    );
    if (change) void reconcileWrite(change);
  });
}
