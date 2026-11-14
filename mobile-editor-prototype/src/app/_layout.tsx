import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useResolveClassNames } from 'uniwind';
import '../global.css';
import { migrate } from '../features/notes/db/migrate';
import { DATABASE_NAME } from '../features/notes/db/schema';
import {
  EditorHostProvider,
  FADE_MS,
} from '../features/notes/editor/host/editor-host';
import { NotesProvider } from '../features/notes/session';

export default function RootLayout() {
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
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrate}>
        <NotesProvider>
          <EditorHostProvider>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor },
              }}
            >
              {/* The shared editor fades in place, so the note screen fades too. */}
              <Stack.Screen
                name="notes/[id]"
                options={{ animation: 'fade', animationDuration: FADE_MS }}
              />
              <Stack.Screen
                name="tags/[id]"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.6, 1],
                  sheetGrabberVisible: true,
                }}
              />
            </Stack>
          </EditorHostProvider>
        </NotesProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}
