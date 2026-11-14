import { useState, type ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { Pressable, Text, View } from 'react-native';

const StyledSafeAreaView = withUniwind(SafeAreaView);

type AddMenuProps = {
  onNewNote: () => void;
  // Omitted inside a folder, where folders can't be nested.
  onNewFolder?: () => void;
};

// The search screen passes neither add action.
export type ListShellProps = Partial<AddMenuProps> & {
  onBack?: () => void;
  onSearch?: () => void;
  children: ReactNode;
};

export function ListShell({
  onBack,
  onSearch,
  onNewNote,
  onNewFolder,
  children,
}: ListShellProps) {
  return (
    <StyledSafeAreaView className="flex-1 bg-zinc-50 dark:bg-zinc-900">
      <View className="z-10 min-h-11 flex-row items-center justify-between px-3">
        {onBack ? <BackButton onPress={onBack} /> : <View />}
        <View className="flex-row items-center gap-2">
          {onSearch && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search"
              onPress={onSearch}
              className="size-11 items-center justify-center rounded-full bg-zinc-200 active:opacity-75 dark:bg-zinc-800"
            >
              <Text className="text-xl text-zinc-900 dark:text-zinc-100">
                ⌕
              </Text>
            </Pressable>
          )}
          {onNewNote && (
            <AddMenu onNewNote={onNewNote} onNewFolder={onNewFolder} />
          )}
        </View>
      </View>
      {children}
    </StyledSafeAreaView>
  );
}

function AddMenu({ onNewNote, onNewFolder }: AddMenuProps) {
  const [open, setOpen] = useState(false);
  const options = [
    { label: 'New Note', onPress: onNewNote },
    ...(onNewFolder ? [{ label: 'New Folder', onPress: onNewFolder }] : []),
  ];

  return (
    <View className="z-10">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        className="size-11 items-center justify-center rounded-full bg-zinc-200 active:opacity-75 dark:bg-zinc-800"
      >
        <Text className="text-2xl text-zinc-900 dark:text-zinc-100">+</Text>
      </Pressable>
      {open && (
        <View className="absolute right-0 top-12 w-44 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800">
          {options.map((option) => (
            <Pressable
              key={option.label}
              accessibilityRole="menuitem"
              onPress={() => {
                setOpen(false);
                option.onPress();
              }}
              className="min-h-11 justify-center px-4 active:bg-zinc-200 dark:active:bg-zinc-700"
            >
              <Text className="text-base text-zinc-900 dark:text-zinc-100">
                {option.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={onPress}
      className="size-11 items-center justify-center"
    >
      <Text className="text-[32px] text-zinc-900 dark:text-zinc-100">‹</Text>
    </Pressable>
  );
}

// Only the iOS shell extends the list under a toolbar rail.
export function useRailInset() {
  return 0;
}
