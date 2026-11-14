import { Redirect, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { Alert, Text, View } from 'react-native';
import { EntryRow, EntryTitleInput, type Entry } from './entry-row';
import { ListShell, useRailInset } from './list-shell';
import { SearchResults } from './search/search-results';
import { useNotes, type EntryKind } from './session';

// Centres content in a readable column inside the full-width list.
const column = 'mx-auto w-full max-w-2xl px-5';

type Editing = { kind: EntryKind; id: string; isNew: boolean };

export function NotesList({ folderId }: { folderId: string | null }) {
  const { notes, folders, createNote, createFolder, renameEntry, removeEntry } =
    useNotes();
  const router = useRouter();
  const railInset = useRailInset();
  const list = useRef<FlashListRef<Entry>>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [query, setQuery] = useState('');
  const currentFolder = folders.find((folder) => folder.id === folderId);
  if (folderId !== null && !currentFolder) return <Redirect href="/" />;

  const entries: Entry[] = [
    ...(folderId === null
      ? folders.map((folder) => ({
          kind: 'folder' as const,
          id: folder.id,
          title: folder.name,
        }))
      : []),
    ...notes
      .filter((note) => folderId === null || note.folderId === folderId)
      .sort((a, b) => b.editedAt - a.editedAt || a.id.localeCompare(b.id))
      .map((note) => ({
        kind: 'note' as const,
        id: note.id,
        title: note.title,
        folderName:
          folderId === null
            ? folders.find((folder) => folder.id === note.folderId)?.name
            : undefined,
      })),
  ];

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

  function confirmDelete(entry: Entry) {
    const count =
      entry.kind === 'folder'
        ? notes.filter((note) => note.folderId === entry.id).length
        : 0;
    Alert.alert(
      `Delete “${entry.title.trim() || 'Untitled'}”?`,
      count > 0
        ? `This also deletes the ${count === 1 ? 'note' : `${count.toLocaleString()} notes`} in this folder.`
        : undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => removeEntry({ kind: entry.kind, id: entry.id }),
        },
      ]
    );
  }

  return (
    <ListShell
      onBack={
        currentFolder
          ? () => {
              if (router.canGoBack()) router.back();
              else router.replace('/');
            }
          : undefined
      }
      search={{ prompt: 'Search notes', value: query, onChange: setQuery }}
      onNewNote={() => startNew('note')}
      onNewFolder={folderId === null ? () => startNew('folder') : undefined}
    >
      {query.trim() ? (
        <SearchResults query={query} />
      ) : (
        // The list spans the screen so its scrollbar sits at the edge.
        <View className="flex-1">
          <View style={{ paddingRight: railInset }}>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              className={`${column} mb-3 mt-2 text-4xl font-bold text-zinc-900 dark:text-zinc-50`}
            >
              {currentFolder ? currentFolder.name : 'All Notes'}
            </Text>
          </View>
          <FlashList
            ref={list}
            data={entries}
            // Rows are recycled, so they must re-render when the edited row changes.
            extraData={[editing, railInset]}
            keyboardShouldPersistTaps="handled"
            // Leaves room for the search button that floats over the list's end.
            contentContainerStyle={{ paddingBottom: 72 }}
            keyExtractor={(entry) => `${entry.kind}:${entry.id}`}
            // Keeps the focused title input from being recycled into a plain row.
            getItemType={(entry) =>
              editing?.kind === entry.kind && editing.id === entry.id
                ? 'editing'
                : entry.kind
            }
            ListEmptyComponent={
              <Text
                className={`${column} py-8 text-center text-zinc-600 dark:text-zinc-400`}
              >
                {folderId === null ? 'No notes yet' : 'No notes in this folder'}
              </Text>
            }
            // Keeps the scrollbar at the screen edge instead of beside the rail.
            automaticallyAdjustsScrollIndicatorInsets={false}
            renderItem={({ item: entry }) => (
              <View style={{ paddingRight: railInset }}>
                <View className={column}>
                  {editing?.kind === entry.kind && editing.id === entry.id ? (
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
                </View>
              </View>
            )}
          />
        </View>
      )}
    </ListShell>
  );
}
