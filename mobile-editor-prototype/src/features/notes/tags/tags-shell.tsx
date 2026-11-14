import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { SearchField } from '../search-field';

const StyledSafeAreaView = withUniwind(SafeAreaView);

export const TAG_SEARCH_PROMPT = 'Search tags or create new tag...';

export type TagsShellProps = {
  term: string;
  onTermChange: (term: string) => void;
  // Changes whenever the term is emptied from code.
  termResetKey: number;
  onSubmitTerm: () => void;
  onCancel: () => void;
  onSave: () => void;
  children: ReactNode;
};

export function TagsShell({
  term,
  onTermChange,
  onSubmitTerm,
  onCancel,
  onSave,
  children,
}: TagsShellProps) {
  return (
    <StyledSafeAreaView className="flex-1 bg-zinc-50 dark:bg-zinc-900">
      <View className="min-h-11 flex-row items-center justify-between px-5">
        <HeaderButton label="Cancel" onPress={onCancel} />
        <Text
          accessibilityRole="header"
          className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
        >
          Edit Tags
        </Text>
        <HeaderButton label="Save" onPress={onSave} />
      </View>
      <SearchField
        autoFocus
        prompt={TAG_SEARCH_PROMPT}
        value={term}
        onChange={onTermChange}
        onSubmit={onSubmitTerm}
      />
      {children}
    </StyledSafeAreaView>
  );
}

function HeaderButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      className="min-h-11 justify-center active:opacity-60"
    >
      <Text className="text-base font-medium text-zinc-900 dark:text-zinc-100">
        {label}
      </Text>
    </Pressable>
  );
}
