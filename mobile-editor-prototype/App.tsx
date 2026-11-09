import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import './global.css';
import { isTextFormat, type BlockType, type EditorCommand } from './block-types';
import Editor from './editor';
import { EditorShell } from './editor-shell';

function NoteEditor() {
  const [block, setBlock] = useState<BlockType>('paragraph');
  const [command, setCommand] = useState<EditorCommand | null>(null);

  function sendCommand(action: BlockType | 'undo' | 'redo') {
    setCommand((previous) => ({ id: (previous?.id ?? 0) + 1, action }));
  }

  async function onBlockChange(value: BlockType) {
    setBlock(value);
  }


  return (
    <EditorShell block={block} sendCommand={sendCommand}>
      <Editor
        dom={{
          style: styles.editor,
          useExpoDOMWebView: false,
          ...(Platform.OS === 'ios' ? {
            menuItems: [
              { key: 'bold', label: 'Bold' },
              { key: 'italic', label: 'Italic' },
              { key: 'underline', label: 'Underline' },
              { key: 'strikethrough', label: 'Strikethrough' },
            ],
            onCustomMenuSelection: ({ nativeEvent }) => {
              if (!isTextFormat(nativeEvent.key) || !nativeEvent.selectedText) return;
              const format = nativeEvent.key;
              const selectedText = nativeEvent.selectedText;
              setCommand((previous) => ({ id: (previous?.id ?? 0) + 1, action: 'format', format, selectedText }));
            },
          } : {}),
        }}
        command={command}
        onBlockChange={onBlockChange}
        nativeSelectionMenu={Platform.OS === 'ios'}
      />
    </EditorShell>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <NoteEditor />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ editor: { flex: 1 } });
