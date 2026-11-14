import { FlashList } from '@shopify/flash-list';
import { Link, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ListShell, useRailInset } from '../list-shell';
import { useNotes } from '../session';
import { buildSearch, type SearchRow } from './query';

// Centres content in a readable column inside the full-width list.
const column = 'mx-auto w-full max-w-2xl px-5';

export function SearchScreen() {
  const db = useSQLiteContext();
  const { notes, folders } = useNotes();
  const router = useRouter();
  const railInset = useRailInset();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchRow[]>([]);
  const hasSearch = buildSearch(query) !== null;

  // Runs off the JS thread, and again when notes change so results stay current.
  useEffect(() => {
    const search = buildSearch(query);
    if (!search) return;
    let stale = false;
    db.getAllAsync<SearchRow>(search.sql, search.params)
      .then((rows) => {
        if (!stale) setResults(rows);
      })
      .catch(console.warn);
    return () => {
      stale = true;
    };
  }, [db, query, notes]);

  return (
    <ListShell
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
      search={{ prompt: 'Search notes', value: query, onChange: setQuery }}
    >
      <FlashList
        data={hasSearch ? results : []}
        extraData={railInset}
        keyExtractor={(row) => row.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // Keeps the scrollbar at the screen edge instead of beside the rail.
        automaticallyAdjustsScrollIndicatorInsets={false}
        // Leaves room for the search field that floats over the list's end.
        contentContainerStyle={{ paddingBottom: 72 }}
        ListEmptyComponent={
          <View style={{ paddingRight: railInset }}>
            <Text
              className={`${column} py-8 text-center text-zinc-600 dark:text-zinc-400`}
            >
              {hasSearch
                ? 'No results'
                : 'Try a word, a "quoted phrase", -exclude, #tag, f:title or s:updated'}
            </Text>
          </View>
        }
        renderItem={({ item: row }) => (
          <View style={{ paddingRight: railInset }}>
            <View className={column}>
              <SearchResult
                row={row}
                folderName={
                  folders.find((folder) => folder.id === row.folderId)?.name
                }
              />
            </View>
          </View>
        )}
      />
    </ListShell>
  );
}

function SearchResult({
  row,
  folderName,
}: {
  row: SearchRow;
  folderName: string | undefined;
}) {
  return (
    <Link href={{ pathname: '/notes/[id]', params: { id: row.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        className="min-h-14 justify-center gap-1 border-b border-zinc-200 px-1 py-3 active:bg-zinc-100 dark:border-zinc-800 dark:active:bg-zinc-800"
      >
        <View className="flex-row items-center gap-2">
          <Text
            numberOfLines={1}
            className="flex-1 text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            {row.title.trim() || 'Untitled'}
          </Text>
          {folderName && (
            <Text className="text-xs text-zinc-600 dark:text-zinc-400">
              {folderName}
            </Text>
          )}
        </View>
        {row.snippet && (
          <Text
            numberOfLines={2}
            className="text-sm text-zinc-600 dark:text-zinc-400"
          >
            {/* The query wraps each hit in <mark>, so odd parts are hits. */}
            {row.snippet.split(/<\/?mark>/).map((part, index) =>
              index % 2 === 1 ? (
                <Text
                  key={index}
                  className="font-semibold text-zinc-900 dark:text-zinc-50"
                >
                  {part}
                </Text>
              ) : (
                part
              )
            )}
          </Text>
        )}
      </Pressable>
    </Link>
  );
}
