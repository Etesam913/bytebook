import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { NoteEditor } from '../../features/notes/editor/note-editor';
import { useNotes } from '../../features/notes/session';

export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <NoteRoute key={id} id={id} />;
}

function NoteRoute({ id }: { id: string }) {
  const { notes, saveNote } = useNotes();
  const [note] = useState(() => notes.find((item) => item.id === id));
  if (!note) return <Redirect href="/" />;

  return (
    <NoteEditor
      note={note}
      onSave={(title, body) => saveNote({ id: note.id, title, body })}
    />
  );
}
