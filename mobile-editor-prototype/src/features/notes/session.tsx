import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  createEditor,
} from 'lexical';
import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import generatedNotes from './generated-notes.json';

const seedFolders = [
  { id: 'projects', name: 'Projects' },
  { id: 'reference', name: 'Reference' },
  { id: 'ideas', name: 'Ideas' },
  { id: 'archive', name: 'Archive' },
];

export type Note = {
  id: string;
  folderId: string | null;
  title: string;
  body: string | undefined;
  editedAt: number;
};

// Serialises one paragraph once, then swaps the text in for each note.
const TEXT_SLOT = '__NOTE_TEXT__';
let bodyTemplate: string | undefined;
function paragraphBody(text: string) {
  if (bodyTemplate === undefined) {
    const editor = createEditor();
    editor.update(
      () => {
        $getRoot().append(
          $createParagraphNode().append($createTextNode(TEXT_SLOT))
        );
      },
      { discrete: true }
    );
    bodyTemplate = JSON.stringify(editor.getEditorState().toJSON());
  }
  // A function replacement keeps `$` in the text from being interpreted.
  return bodyTemplate.replace(TEXT_SLOT, () =>
    JSON.stringify(text).slice(1, -1)
  );
}

function seedNotes(): Note[] {
  const samples = [
    {
      id: 'welcome',
      folderId: null,
      title: 'Welcome to Bytebook',
      text: 'Start a new note or open an example to try the editor.',
    },
    {
      id: 'release-notes',
      folderId: 'projects',
      title: 'Release notes',
      text: 'Draft the changelog and check the upgrade steps.',
    },
    {
      id: 'shell-notes',
      folderId: 'reference',
      title: 'Shell notes',
      text: 'Use rg --files to find a file by name.',
    },
    {
      id: 'meeting',
      folderId: 'projects',
      title: 'Project kickoff',
      text: 'Decide what to build first and agree on the next milestone.',
    },
  ];
  const newest = Date.UTC(2026, 0, samples.length);
  const day = 24 * 60 * 60_000;
  return [
    ...samples.map(({ text, ...sample }, index) => ({
      ...sample,
      body: paragraphBody(text),
      editedAt: Date.UTC(2026, 0, samples.length - index),
    })),
    // A stress-test folder, written by `bun run generate:notes`.
    ...generatedNotes.map(([title, text], index) => ({
      id: `archive-${index + 1}`,
      folderId: 'archive',
      title,
      body: paragraphBody(text),
      editedAt: newest - (samples.length + index) * day,
    })),
  ];
}

export type Folder = { id: string; name: string };
export type EntryKind = 'note' | 'folder';
type EntryRef = { kind: EntryKind; id: string };

type Session = {
  notes: Note[];
  folders: Folder[];
  createNote: (folderId: string | null) => string;
  createFolder: () => string;
  renameEntry: (entry: EntryRef & { title: string }) => void;
  removeEntry: (entry: EntryRef) => void;
  saveNote: (note: Pick<Note, 'id' | 'title' | 'body'>) => void;
};

const NotesContext = createContext<Session | null>(null);

export function NotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState(seedNotes);
  const [folders, setFolders] = useState<Folder[]>(seedFolders);
  const nextId = useRef(0);

  function createNote(folderId: string | null) {
    const id = `note-${++nextId.current}`;
    setNotes((current) => [
      ...current,
      {
        id,
        folderId,
        title: '',
        body: undefined,
        text: '',
        editedAt: Date.now(),
      },
    ]);
    return id;
  }

  function createFolder() {
    const id = `folder-${++nextId.current}`;
    setFolders((current) => [{ id, name: '' }, ...current]);
    return id;
  }

  function renameEntry({ kind, id, title }: EntryRef & { title: string }) {
    if (kind === 'folder') {
      setFolders((current) =>
        current.map((folder) =>
          folder.id === id ? { ...folder, name: title } : folder
        )
      );
      return;
    }
    setNotes((current) =>
      current.map((note) =>
        note.id === id && note.title !== title
          ? { ...note, title, editedAt: Date.now() }
          : note
      )
    );
  }

  function removeEntry({ kind, id }: EntryRef) {
    if (kind === 'folder') {
      setFolders((current) => current.filter((folder) => folder.id !== id));
    } else {
      setNotes((current) => current.filter((note) => note.id !== id));
    }
  }

  function saveNote({ id, title, body }: Pick<Note, 'id' | 'title' | 'body'>) {
    setNotes((current) =>
      current.map((note) =>
        note.id === id && (note.title !== title || note.body !== body)
          ? { ...note, title, body, editedAt: Date.now() }
          : note
      )
    );
  }

  return (
    <NotesContext.Provider
      value={{
        notes,
        folders,
        createNote,
        createFolder,
        renameEntry,
        removeEntry,
        saveNote,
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
