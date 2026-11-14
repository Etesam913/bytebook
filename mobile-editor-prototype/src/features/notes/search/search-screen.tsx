import { FlashList } from '@shopify/flash-list';
import { Link, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useDeferredValue, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ListShell, useRailInset } from '../list-shell';
import { useNotes } from '../session';
import { buildSearch, type SearchRow } from './query';

// Centres content in a readable column inside the full-width list.
const column = 'mx-auto w-full max-w-2xl px-5';

export function SearchScreen() {
  const db = useSQLiteContext();
  const { folders } = useNotes();
  const router = useRouter();
  const railInset = useRailInset();
  const [query, setQuery] = useState('');
  // Keeps typing responsive while the list catches up.
  const deferredQuery = useDeferredValue(query);
  const search = buildSearch(deferredQuery);
  const results = search
    ? db.getAllSync<SearchRow>(search.sql, search.params)
    : [];

  return (
    <ListShell
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
    >
      <View className="flex-1">
        <View style={{ paddingRight: railInset }}>
          <View className={`${column} mb-2 mt-2`}>
            <TextInput
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
              returnKeyType="search"
              accessibilityLabel="Search notes"
              placeholder="Search notes"
              placeholderTextColorClassName="accent-zinc-400 dark:accent-zinc-500"
              value={query}
              onChangeText={setQuery}
              className="min-h-11 rounded-xl bg-zinc-200 px-3 text-base text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </View>
        </View>
        <FlashList
          data={results}
          extraData={railInset}
          keyExtractor={(row) => row.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          // Keeps the scrollbar at the screen edge instead of beside the rail.
          automaticallyAdjustsScrollIndicatorInsets={false}
          ListEmptyComponent={
            <Text
              className={`${column} py-8 text-center text-zinc-600 dark:text-zinc-400`}
            >
              {deferredQuery.trim()
                ? 'No results'
                : 'Try a word, a "quoted phrase", -exclude, #tag, f:title or s:updated'}
            </Text>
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
      </View>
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
