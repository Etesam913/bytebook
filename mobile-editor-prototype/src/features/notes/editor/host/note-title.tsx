import { useState } from 'react';
import { TextInput } from 'react-native';

export function NoteTitle() {
  const [title, setTitle] = useState('');

  return (
    <TextInput
      accessibilityLabel="Note title"
      placeholder="Untitled"
      placeholderTextColorClassName="accent-stone-400 dark:accent-stone-500"
      value={title}
      onChangeText={setTitle}
      returnKeyType="done"
      className="h-11 min-w-0 flex-1 text-left text-[19px] font-semibold text-[#20201e] dark:text-stone-100"
    />
  );
}
