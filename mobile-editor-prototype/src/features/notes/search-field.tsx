import { TextInput } from 'react-native';

// The search field for platforms without the system one in the toolbar.
export function SearchField({
  prompt,
  value,
  onChange,
  onSubmit,
  autoFocus = false,
}: {
  prompt: string;
  value: string;
  onChange: (text: string) => void;
  // Return calls this and keeps the keyboard up, instead of ending the search.
  onSubmit?: () => void;
  autoFocus?: boolean;
}) {
  return (
    <TextInput
      autoFocus={autoFocus}
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      clearButtonMode="while-editing"
      returnKeyType={onSubmit ? 'done' : 'search'}
      submitBehavior={onSubmit ? 'submit' : undefined}
      onSubmitEditing={onSubmit}
      accessibilityLabel={prompt}
      placeholder={prompt}
      placeholderTextColorClassName="accent-zinc-400 dark:accent-zinc-500"
      value={value}
      onChangeText={onChange}
      className="mx-5 my-2 min-h-11 rounded-xl bg-zinc-200 px-3 text-base text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
    />
  );
}
