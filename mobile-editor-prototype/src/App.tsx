import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useResolveClassNames } from 'uniwind';
import './global.css';
import { NoteEditor } from './features/notes/editor/note-editor';

export default function App() {
  const { backgroundColor } = useResolveClassNames(
    'bg-zinc-50 dark:bg-zinc-900'
  );
  useEffect(() => {
    if (Platform.OS === 'ios' && backgroundColor) {
      void setBackgroundColorAsync(backgroundColor).catch(console.warn);
    }
  }, [backgroundColor]);

  return (
    <SafeAreaProvider style={{ backgroundColor }}>
      <StatusBar style="auto" />
      <NoteEditor />
    </SafeAreaProvider>
  );
}
