import { FlashList } from '@shopify/flash-list';
import { Link } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { rowClassName, titleClassName } from '../entry-row';
import { ListColumn, ListMessage, listEndPadding } from '../list-column';
import { useNotes } from '../session';
import { buildSearch, type SearchRow } from './query';

// Replaces a note list while its search field has text.
export function SearchResults({ query }: { query: string }) {
  const db = useSQLiteContext();
  const { notes, folders } = useNotes();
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
    <FlashList
      data={hasSearch ? results : []}
      keyExtractor={(row) => row.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      // Keeps the scrollbar at the screen edge instead of beside the rail.
      automaticallyAdjustsScrollIndicatorInsets={false}
      contentContainerStyle={listEndPadding}
      ListEmptyComponent={<ListMessage>No results</ListMessage>}
      renderItem={({ item: row }) => (
        <ListColumn>
          <SearchResult
            row={row}
            folderName={
              folders.find((folder) => folder.id === row.folderId)?.name
            }
          />
        </ListColumn>
      )}
    />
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
        className={`${rowClassName} gap-1 active:bg-zinc-100 dark:active:bg-zinc-800`}
      >
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className={titleClassName}>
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
