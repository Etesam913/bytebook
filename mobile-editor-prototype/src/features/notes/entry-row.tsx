import { Link, useRouter, type Href } from 'expo-router';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Folder } from '../../icons/folder';
import { Note } from '../../icons/page';
import type { EntryKind } from './session';

export type Entry = {
  kind: EntryKind;
  id: string;
  title: string;
  // Shown beside notes when the list mixes folders.
  folderName?: string;
};

export const rowClassName =
  'min-h-14 justify-center border-b border-zinc-200 px-1 py-3 dark:border-zinc-800';
export const titleClassName =
  'flex-1 text-base font-semibold text-zinc-900 dark:text-zinc-100';

function Glyph({ kind }: { kind: EntryKind }) {
  return (
    // Fixed width keeps titles aligned across icons of different widths.
    <View className="w-6 items-center">
      {kind === 'folder' ? <Folder /> : <Note />}
    </View>
  );
}

export function EntryRow({
  entry,
  onRename,
  onDelete,
}: {
  entry: Entry;
  onRename: () => void;
  onDelete: () => void;
}) {
  const router = useRouter();
  const { kind, id, title, folderName } = entry;
  const href: Href =
    kind === 'folder'
      ? { pathname: '/folders/[id]', params: { id } }
      : { pathname: '/notes/[id]', params: { id } };

  return (
    <Link href={href} asChild>
      <Link.Trigger>
        <Pressable
          accessibilityRole="button"
          // iOS shows the native menu below on long press instead.
          onLongPress={Platform.OS === 'ios' ? undefined : onRename}
          className={`${rowClassName} active:bg-zinc-100 dark:active:bg-zinc-800`}
        >
          <View className="flex-row items-center gap-2">
            <Glyph kind={kind} />
            <Text numberOfLines={1} className={titleClassName}>
              {title.trim() || 'Untitled'}
            </Text>
            {folderName && (
              <Text className="text-xs text-zinc-600 dark:text-zinc-400">
                {folderName}
              </Text>
            )}
          </View>
        </Pressable>
      </Link.Trigger>
      <Link.Menu>
        <Link.MenuAction icon="pencil" onPress={onRename}>
          Rename
        </Link.MenuAction>
        {/* Folders have no tags. */}
        {kind === 'note' && (
          <Link.MenuAction
            icon="tag"
            onPress={() =>
              router.push({ pathname: '/tags/[id]', params: { id } })
            }
          >
            Edit Tags
          </Link.MenuAction>
        )}
        <Link.MenuAction icon="trash" destructive onPress={onDelete}>
          Delete
        </Link.MenuAction>
      </Link.Menu>
    </Link>
  );
}

export function EntryTitleInput({
  entry: { kind, title },
  onFinish,
}: {
  entry: Entry;
  onFinish: (title: string) => void;
}) {
  return (
    <View className={`${rowClassName} flex-row items-center gap-2`}>
      <Glyph kind={kind} />
      <TextInput
        autoFocus
        selectTextOnFocus
        accessibilityLabel={kind === 'folder' ? 'Folder name' : 'Note title'}
        defaultValue={title}
        placeholder={kind === 'folder' ? 'New Folder' : 'New Note'}
        placeholderTextColorClassName="accent-zinc-400 dark:accent-zinc-500"
        returnKeyType="done"
        onEndEditing={({ nativeEvent }) => onFinish(nativeEvent.text)}
        className={`${titleClassName} p-0`}
      />
    </View>
  );
}
