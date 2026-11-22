import { Redirect } from 'expo-router';
import { useRef, useState } from 'react';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { Alert, Text, View } from 'react-native';
import { useAuth } from '../auth/session';
import { EntryRow, EntryTitleInput, type Entry } from './entry-row';
import { ListColumn, ListMessage, listEndPadding } from './list-column';
import { ListShell } from './list-shell';
import { SearchResults } from './search/search-results';
import { useNotes, type EntryKind } from './session';
import { useGoBack } from './use-go-back';

type Editing = { kind: EntryKind; id: string; isNew: boolean };

export function NotesList({ folderId }: { folderId: string | null }) {
  const { notes, folders, createNote, createFolder, renameEntry, removeEntry } =
    useNotes();
  const goBack = useGoBack();
  const { signOut } = useAuth();
  const list = useRef<FlashListRef<Entry>>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [query, setQuery] = useState('');
  const isAllNotes = folderId === null;
  const currentFolder = folders.find((folder) => folder.id === folderId);
  if (!isAllNotes && !currentFolder) return <Redirect href="/" />;

  const folderEntries: Entry[] = folders.map((folder) => ({
    kind: 'folder',
    id: folder.id,
    title: folder.name,
  }));
  const noteEntries: Entry[] = notes
    .filter((note) => isAllNotes || note.folderId === folderId)
    .sort((a, b) => b.editedAt - a.editedAt || a.id.localeCompare(b.id))
    .map((note) => ({
      kind: 'note',
      id: note.id,
      title: note.title,
      // All Notes mixes folders, so each note says where it lives.
      folderName: isAllNotes
        ? folders.find((folder) => folder.id === note.folderId)?.name
        : undefined,
    }));
  const entries = isAllNotes ? [...folderEntries, ...noteEntries] : noteEntries;

  const isEditing = (entry: Entry) =>
    editing?.kind === entry.kind && editing.id === entry.id;

  function startNew(kind: EntryKind) {
    const id = kind === 'note' ? createNote(folderId) : createFolder();
    setEditing({ kind, id, isNew: true });
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }

  function finishEditing(title: string) {
    if (!editing) return;
    const { kind, id, isNew } = editing;
    setEditing(null);
    // A blank name cancels: new entries are dropped, renames keep the old name.
    if (title.trim()) renameEntry({ kind, id, title: title.trim() });
    else if (isNew) removeEntry({ kind, id });
  }

  function confirmDelete({ kind, id, title }: Entry) {
    const noteCount =
      kind === 'folder'
        ? notes.filter((note) => note.folderId === id).length
        : 0;
    Alert.alert(
      `Delete “${title.trim() || 'Untitled'}”?`,
      folderContentsWarning(noteCount),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => removeEntry({ kind, id }),
        },
      ]
    );
  }

  return (
    <ListShell
      onBack={currentFolder ? goBack : undefined}
      search={{ prompt: 'Search notes', value: query, onChange: setQuery }}
      onNewNote={() => startNew('note')}
      onNewFolder={isAllNotes ? () => startNew('folder') : undefined}
      onSignOut={signOut}
    >
      {query.trim() ? (
        <SearchResults query={query} />
      ) : (
        // The list spans the screen so its scrollbar sits at the edge.
        <View className="flex-1">
          <ListColumn>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              className="mb-3 mt-2 text-4xl font-bold text-zinc-900 dark:text-zinc-50"
            >
              {currentFolder ? currentFolder.name : 'All Notes'}
            </Text>
          </ListColumn>
          <FlashList
            ref={list}
            data={entries}
            // Rows are recycled, so they must re-render when the edited row changes.
            extraData={editing}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={listEndPadding}
            keyExtractor={(entry) => `${entry.kind}:${entry.id}`}
            // Keeps the focused title input from being recycled into a plain row.
            getItemType={(entry) => (isEditing(entry) ? 'editing' : entry.kind)}
            ListEmptyComponent={
              <ListMessage>
                {isAllNotes ? 'No notes yet' : 'No notes in this folder'}
              </ListMessage>
            }
            // Keeps the scrollbar at the screen edge instead of beside the rail.
            automaticallyAdjustsScrollIndicatorInsets={false}
            renderItem={({ item: entry }) => (
              <ListColumn>
                {isEditing(entry) ? (
                  <EntryTitleInput entry={entry} onFinish={finishEditing} />
                ) : (
                  <EntryRow
                    entry={entry}
                    onDelete={() => confirmDelete(entry)}
                    onRename={() =>
                      setEditing({
                        kind: entry.kind,
                        id: entry.id,
                        isNew: false,
                      })
                    }
                  />
                )}
              </ListColumn>
            )}
          />
        </View>
      )}
    </ListShell>
  );
}

// Deleting a folder takes its notes with it, so the alert says how many.
function folderContentsWarning(noteCount: number) {
  if (noteCount === 0) return undefined;
  const contents =
    noteCount === 1 ? 'the note' : `the ${noteCount.toLocaleString()} notes`;
  return `This also deletes ${contents} in this folder.`;
}
