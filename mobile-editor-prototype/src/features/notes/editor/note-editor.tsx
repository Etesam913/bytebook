import { usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import type { NoteDocument } from '../session';
import { EditorSlot, useEditorHost } from './host/editor-host';
import { EditorShell } from './host/editor-shell';

export function NoteEditor({
  note,
  onSave,
}: {
  note: NoteDocument;
  onSave: (title: string, body: string | undefined) => void;
}) {
  const router = useRouter();
  const { api, readySession, selection } = useEditorHost();
  const [session] = useState(api.reserveSession);
  const ready = readySession === session;
  const saving = useRef(false);
  const [title, setTitle] = useState(note.title);
  const latestTitle = useRef(title);
  const [canLeave, setCanLeave] = useState(false);
  const [snapshotFailed, setSnapshotFailed] = useState(false);

  useEffect(() => {
    api.open(session, note.body);
    return () => api.close(session);
  }, [api, session, note.body]);

  function finishEditing(body: string | undefined, repeat: () => void) {
    onSave(latestTitle.current, body);
    api.close(session);
    setCanLeave(true);
    repeat();
  }

  usePreventRemove(!canLeave, ({ repeat }) => {
    if (saving.current) return;
    setSnapshotFailed(false);

    if (!ready) {
      // Until this note renders, the shared editor still holds the last one.
      finishEditing(note.body, repeat);
      return;
    }

    saving.current = true;
    void api.requestSnapshot().then((snapshot) => {
      saving.current = false;
      if (snapshot) finishEditing(snapshot.body, repeat);
      else setSnapshotFailed(true);
    });
  });

  return (
    <EditorShell
      block={selection.block}
      title={title}
      onTitleChange={(value) => {
        latestTitle.current = value;
        setTitle(value);
      }}
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
      onEditTags={() =>
        router.push({ pathname: '/tags/[id]', params: { id: note.id } })
      }
      sendCommand={(action) => api.sendCommand({ action })}
    >
      {snapshotFailed && (
        <Text
          accessibilityRole="alert"
          className="px-5 py-2 text-sm text-red-700 dark:text-red-300"
        >
          Couldn’t save the note. Tap Back to try again.
        </Text>
      )}
      <EditorSlot ready={ready} />
    </EditorShell>
  );
}
