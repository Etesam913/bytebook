import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { extractText } from './db/lexical-text';
import { uniqueTrimmed } from './tags/tags';

// List metadata only; bodies stay in SQLite until a note is opened.
export type Note = {
  id: string;
  folderId: string | null;
  title: string;
  editedAt: number;
};
export type NoteDocument = Note & { body: string | undefined };

export type Folder = { id: string; name: string };
export type EntryKind = 'note' | 'folder';
type EntryRef = { kind: EntryKind; id: string };

type Session = {
  notes: Note[];
  folders: Folder[];
  loadNote: (id: string) => NoteDocument | undefined;
  createNote: (folderId: string | null) => string;
  createFolder: () => string;
  renameEntry: (entry: EntryRef & { title: string }) => void;
  removeEntry: (entry: EntryRef) => void;
  saveNote: (note: Pick<NoteDocument, 'id' | 'title' | 'body'>) => void;
  getNoteTags: (id: string) => string[];
  getAllTags: () => string[];
  setNoteTags: (id: string, tags: string[]) => void;
};

const NotesContext = createContext<Session | null>(null);

// State mirrors the database for the lists; every change writes through to SQLite.
export function NotesProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [notes, setNotes] = useState(() =>
    db.getAllSync<Note>(
      'SELECT id, folder_id AS folderId, title, edited_at AS editedAt FROM notes'
    )
  );
  const [folders, setFolders] = useState(() =>
    db.getAllSync<Folder>('SELECT id, name FROM folders ORDER BY pk DESC')
  );

  // Random ids, since a counter would restart and collide after a reload.
  function newId(prefix: string) {
    const row = db.getFirstSync<{ id: string }>(
      'SELECT lower(hex(randomblob(8))) AS id'
    );
    return `${prefix}-${row!.id}`;
  }

  // Mirrors a saved title and edit time into the list state.
  function showNoteEdit({ id, title, editedAt }: Omit<Note, 'folderId'>) {
    setNotes((current) =>
      current.map((note) =>
        note.id === id ? { ...note, title, editedAt } : note
      )
    );
  }

  function selectTags(source: string, params: string[] = []) {
    return db.getAllSync<{ tag: string }>(source, params).map((row) => row.tag);
  }

  function loadNote(id: string) {
    const row = db.getFirstSync<Note & { body: string | null }>(
      `SELECT id, folder_id AS folderId, title, body, edited_at AS editedAt
       FROM notes WHERE id = ?`,
      [id]
    );
    return row ? { ...row, body: row.body ?? undefined } : undefined;
  }

  function createNote(folderId: string | null) {
    const id = newId('note');
    const editedAt = Date.now();
    db.runSync(
      `INSERT INTO notes (id, folder_id, title, created_at, edited_at)
       VALUES (?, ?, '', ?, ?)`,
      [id, folderId, editedAt, editedAt]
    );
    setNotes((current) => [...current, { id, folderId, title: '', editedAt }]);
    return id;
  }

  function createFolder() {
    const id = newId('folder');
    db.runSync("INSERT INTO folders (id, name) VALUES (?, '')", [id]);
    setFolders((current) => [{ id, name: '' }, ...current]);
    return id;
  }

  function renameEntry({ kind, id, title }: EntryRef & { title: string }) {
    if (kind === 'folder') {
      db.runSync('UPDATE folders SET name = ? WHERE id = ?', [title, id]);
      setFolders((current) =>
        current.map((folder) =>
          folder.id === id ? { ...folder, name: title } : folder
        )
      );
      return;
    }
    const editedAt = Date.now();
    const { changes } = db.runSync(
      'UPDATE notes SET title = ?, edited_at = ? WHERE id = ? AND title IS NOT ?',
      [title, editedAt, id, title]
    );
    if (!changes) return;
    showNoteEdit({ id, title, editedAt });
  }

  function removeEntry({ kind, id }: EntryRef) {
    if (kind === 'folder') {
      // The foreign key also deletes the folder's notes and their tags.
      db.runSync('DELETE FROM folders WHERE id = ?', [id]);
      setFolders((current) => current.filter((folder) => folder.id !== id));
      setNotes((current) => current.filter((note) => note.folderId !== id));
    } else {
      db.runSync('DELETE FROM notes WHERE id = ?', [id]);
      setNotes((current) => current.filter((note) => note.id !== id));
    }
  }

  function saveNote({
    id,
    title,
    body,
  }: Pick<NoteDocument, 'id' | 'title' | 'body'>) {
    const editedAt = Date.now();
    const stored = body ?? null;
    const { changes } = db.runSync(
      `UPDATE notes SET title = ?, body = ?, text = ?, edited_at = ?
       WHERE id = ? AND (title IS NOT ? OR body IS NOT ?)`,
      [title, stored, extractText(body), editedAt, id, title, stored]
    );
    if (!changes) return;
    showNoteEdit({ id, title, editedAt });
  }

  function getNoteTags(id: string) {
    return selectTags(
      'SELECT tag FROM note_tags WHERE note_id = ? ORDER BY tag',
      [id]
    );
  }

  // Same cap as the desktop's TAGS_SEARCH_LIMIT.
  function getAllTags() {
    return selectTags(
      'SELECT DISTINCT tag FROM note_tags ORDER BY tag LIMIT 1000'
    );
  }

  function setNoteTags(id: string, tags: string[]) {
    db.withTransactionSync(() => {
      db.runSync('DELETE FROM note_tags WHERE note_id = ?', [id]);
      for (const tag of uniqueTrimmed(tags)) {
        db.runSync('INSERT INTO note_tags (note_id, tag) VALUES (?, ?)', [
          id,
          tag,
        ]);
      }
    });
  }

  return (
    <NotesContext.Provider
      value={{
        notes,
        folders,
        loadNote,
        createNote,
        createFolder,
        renameEntry,
        removeEntry,
        saveNote,
        getNoteTags,
        getAllTags,
        setNoteTags,
      }}
    >
      {children}
    </NotesContext.Provider>
  );
}

export function useNotes() {
  const session = useContext(NotesContext);
  if (!session) throw new Error('NotesProvider is missing');
  return session;
}
