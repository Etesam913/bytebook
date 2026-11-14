import type { ReactNode } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';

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
      <TextInput
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        returnKeyType="done"
        // Return adds the tag and keeps the keyboard up for the next one.
        submitBehavior="submit"
        onSubmitEditing={onSubmitTerm}
        accessibilityLabel={TAG_SEARCH_PROMPT}
        placeholder={TAG_SEARCH_PROMPT}
        placeholderTextColorClassName="accent-zinc-400 dark:accent-zinc-500"
        value={term}
        onChangeText={onTermChange}
        className="mx-5 my-2 min-h-11 rounded-xl bg-zinc-200 px-3 text-base text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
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
