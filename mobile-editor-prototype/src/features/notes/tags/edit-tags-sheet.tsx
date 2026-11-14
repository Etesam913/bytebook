import { useRouter } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useNotes } from '../session';
import { uniqueTrimmed } from './tags';
import { TagsShell } from './tags-shell';

// Mirrors the desktop Edit Tags dialog: changes are staged until Save.
export function EditTagsSheet({ noteId }: { noteId: string }) {
  const { getNoteTags, getAllTags, setNoteTags } = useNotes();
  const router = useRouter();
  const [selected, setSelected] = useState(() => getNoteTags(noteId));
  const [knownTags] = useState(getAllTags);
  const [term, setTerm] = useState('');
  const [termResetKey, setTermResetKey] = useState(0);

  const trimmed = term.trim();
  // Newly created tags are only in `selected` until saved.
  const allTags = uniqueTrimmed([...knownTags, ...selected]).sort(byName);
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
    setTermResetKey((key) => key + 1);
  }

  function save() {
    setNoteTags(noteId, selected);
    router.back();
  }

  return (
    <TagsShell
      term={term}
      onTermChange={setTerm}
      termResetKey={termResetKey}
      onSubmitTerm={create}
      onCancel={() => router.back()}
      onSave={save}
    >
      <FlatList
        className="flex-1"
        contentContainerClassName="px-5 pb-8"
        data={shown}
        keyExtractor={(tag) => tag}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <SelectedTags tags={selected} onRemove={toggle} />
            {canCreate && (
              <TagRow accessibilityRole="button" onPress={create}>
                <Text className="w-6 text-center text-lg text-zinc-900 dark:text-zinc-100">
                  +
                </Text>
                <TagRowLabel>Create tag “{trimmed}”</TagRowLabel>
              </TagRow>
            )}
          </>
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
            <TagRow
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel={tag}
              onPress={() => toggle(tag)}
            >
              <Checkbox checked={checked} />
              <TagRowLabel>{tag}</TagRowLabel>
            </TagRow>
          );
        }}
      />
    </TagsShell>
  );
}

const byName = (a: string, b: string) => a.localeCompare(b);

// The note's tags as chips; tapping one removes it.
function SelectedTags({
  tags,
  onRemove,
}: {
  tags: string[];
  onRemove: (tag: string) => void;
}) {
  if (tags.length === 0) return null;
  return (
    <View className="flex-row flex-wrap items-center gap-2 py-3">
      <Text className="text-sm text-zinc-600 dark:text-zinc-400">
        Selected tags:
      </Text>
      {[...tags].sort(byName).map((tag) => (
        <Pressable
          key={tag}
          accessibilityRole="button"
          accessibilityLabel={`Remove tag ${tag}`}
          hitSlop={6}
          onPress={() => onRemove(tag)}
          className="flex-row items-center gap-1 rounded-full bg-zinc-200 px-3 py-1 active:opacity-75 dark:bg-zinc-800"
        >
          <Text className="text-sm text-zinc-900 dark:text-zinc-100">
            {tag}
          </Text>
          <Text className="text-sm text-zinc-500 dark:text-zinc-400">✕</Text>
        </Pressable>
      ))}
    </View>
  );
}

function TagRow(props: Omit<ComponentProps<typeof Pressable>, 'className'>) {
  return (
    <Pressable
      {...props}
      className="min-h-12 flex-row items-center gap-3 border-b border-zinc-200 px-1 active:bg-zinc-100 dark:border-zinc-800 dark:active:bg-zinc-800"
    />
  );
}

function TagRowLabel({ children }: { children: ReactNode }) {
  return (
    <Text
      numberOfLines={1}
      className="flex-1 text-base text-zinc-900 dark:text-zinc-100"
    >
      {children}
    </Text>
  );
}

function Checkbox({ checked }: { checked: boolean }) {
  const boxClassName = checked
    ? 'border-zinc-900 bg-zinc-900 dark:border-zinc-100 dark:bg-zinc-100'
    : 'border-zinc-400 dark:border-zinc-500';
  return (
    <View
      className={`size-6 items-center justify-center rounded-md border ${boxClassName}`}
    >
      {checked && (
        <Text className="text-sm font-bold text-zinc-50 dark:text-zinc-900">
          ✓
        </Text>
      )}
    </View>
  );
}
