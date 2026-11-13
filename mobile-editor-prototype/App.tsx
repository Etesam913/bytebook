import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import './global.css';
import { isTextFormat, type BlockType, type EditorCommand } from './block-types';
import Editor from './editor';
import { EditorShell } from './editor-shell';

function NoteEditor() {
  const [editorSize, setEditorSize] = useState<{ width: number; height: number } | null>(null);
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
      <View className="flex-1" onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width <= 0 || layout.height <= 0) return;
        setEditorSize((current) => current?.width === layout.width && current.height === layout.height ? current : { width: layout.width, height: layout.height });
      }}>
        {editorSize && <Editor
          dom={{
            style: editorSize,
            containerStyle: editorSize,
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
        />}
      </View>
    </EditorShell>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <NoteEditor />
    </SafeAreaProvider>
  );
}

