import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useNotes } from '../session';
import { uniqueTrimmed } from './tags';

// Mirrors the desktop Edit Tags dialog: changes are staged until Save.
export function EditTagsSheet({ noteId }: { noteId: string }) {
  const { getNoteTags, getAllTags, setNoteTags } = useNotes();
  const router = useRouter();
  const [selected, setSelected] = useState(() => getNoteTags(noteId));
  const [knownTags] = useState(getAllTags);
  const [term, setTerm] = useState('');

  const trimmed = term.trim();
  // Newly created tags are only in `selected` until saved.
  const allTags = uniqueTrimmed([...knownTags, ...selected]).sort((a, b) =>
    a.localeCompare(b)
  );
  const shown = allTags.filter((tag) =>
    tag.toLowerCase().includes(trimmed.toLowerCase())
  );
  const canCreate = trimmed !== '' && !allTags.includes(trimmed);

  function toggle(tag: string) {
    setSelected((current) =>
      current.includes(tag)
        ? current.filter((item) => item !== tag)
        : [...current, tag]
    );
  }

  function create() {
    if (!trimmed) return;
    setSelected((current) => uniqueTrimmed([...current, trimmed]));
    setTerm('');
  }

  return (
    <View className="flex-1 bg-zinc-50 px-5 pt-4 dark:bg-zinc-900">
      <View className="min-h-11 flex-row items-center justify-between">
        <HeaderButton label="Cancel" onPress={() => router.back()} />
        <Text
          accessibilityRole="header"
          className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
        >
          Edit Tags
        </Text>
        <HeaderButton
          label="Save"
          strong
          onPress={() => {
            setNoteTags(noteId, selected);
            router.back();
          }}
        />
      </View>

      {selected.length > 0 && (
        <View className="mt-2 flex-row flex-wrap items-center gap-2">
          <Text className="text-sm text-zinc-600 dark:text-zinc-400">
            Selected tags:
          </Text>
          {[...selected]
            .sort((a, b) => a.localeCompare(b))
            .map((tag) => (
              <Pressable
                key={tag}
                accessibilityRole="button"
                accessibilityLabel={`Remove tag ${tag}`}
                hitSlop={6}
                onPress={() => toggle(tag)}
                className="flex-row items-center gap-1 rounded-full bg-zinc-200 px-3 py-1 active:opacity-75 dark:bg-zinc-800"
              >
                <Text className="text-sm text-zinc-900 dark:text-zinc-100">
                  {tag}
                </Text>
                <Text className="text-sm text-zinc-500 dark:text-zinc-400">
                  ✕
                </Text>
              </Pressable>
            ))}
        </View>
      )}

      <TextInput
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        clearButtonMode="while-editing"
        returnKeyType="done"
        // Return adds the tag and keeps the keyboard up for the next one.
        submitBehavior="submit"
        onSubmitEditing={create}
        accessibilityLabel="Search tags or create new tag"
        placeholder="Search tags or create new tag..."
        placeholderTextColorClassName="accent-zinc-400 dark:accent-zinc-500"
        value={term}
        onChangeText={setTerm}
        className="mt-3 min-h-11 rounded-xl bg-zinc-200 px-3 text-base text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
      />

      <FlatList
        className="mt-2 flex-1"
        data={shown}
        keyExtractor={(tag) => tag}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          canCreate ? (
            <Pressable
              accessibilityRole="button"
              onPress={create}
              className={`${rowClassName} active:bg-zinc-100 dark:active:bg-zinc-800`}
            >
              <Text className="w-6 text-center text-lg text-zinc-900 dark:text-zinc-100">
                +
              </Text>
              <Text className="flex-1 text-base text-zinc-900 dark:text-zinc-100">
                Create tag “{trimmed}”
              </Text>
            </Pressable>
          ) : undefined
        }
        ListEmptyComponent={
          canCreate ? undefined : (
            <Text className="py-8 text-center text-zinc-600 dark:text-zinc-400">
              No tags found
            </Text>
          )
        }
        renderItem={({ item: tag }) => {
          const checked = selected.includes(tag);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel={tag}
              onPress={() => toggle(tag)}
              className={`${rowClassName} active:bg-zinc-100 dark:active:bg-zinc-800`}
            >
              <View
                className={`size-6 items-center justify-center rounded-md border ${
                  checked
                    ? 'border-zinc-900 bg-zinc-900 dark:border-zinc-100 dark:bg-zinc-100'
                    : 'border-zinc-400 dark:border-zinc-500'
                }`}
              >
                {checked && (
                  <Text className="text-sm font-bold text-zinc-50 dark:text-zinc-900">
                    ✓
                  </Text>
                )}
              </View>
              <Text
                numberOfLines={1}
                className="flex-1 text-base text-zinc-900 dark:text-zinc-100"
              >
                {tag}
              </Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const rowClassName =
  'min-h-12 flex-row items-center gap-3 border-b border-zinc-200 px-1 dark:border-zinc-800';

function HeaderButton({
  label,
  strong = false,
  onPress,
}: {
  label: string;
  strong?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      className="min-h-11 justify-center active:opacity-60"
    >
      <Text
        className={`text-base text-blue-600 dark:text-blue-400 ${strong ? 'font-semibold' : ''}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
