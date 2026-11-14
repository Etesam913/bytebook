import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { Linking, Platform, processColor, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useResolveClassNames } from 'uniwind';
import './global.css';
import { blockOptions, isBlockType, isTextFormat, type BlockType, type EditorCommand } from './block-types';
import Editor from './editor';
import { EditorShell } from './editor-shell';

function NoteEditor() {
  const { backgroundColor } = useResolveClassNames('bg-zinc-50 dark:bg-zinc-900');
  const [editorSize, setEditorSize] = useState<{ width: number; height: number } | null>(null);
  const [block, setBlock] = useState<BlockType>('paragraph');
  const [command, setCommand] = useState<EditorCommand | null>(null);

  function sendCommand(action: BlockType | 'undo' | 'redo' | 'link') {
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
            style: { ...editorSize, backgroundColor },
            containerStyle: editorSize,
            useExpoDOMWebView: false,
            ...(Platform.OS === 'ios' ? {
              keyboardAccessoryMenu: JSON.stringify({
                backgroundColor: processColor(backgroundColor),
                options: blockOptions.map(([key, label]) => ({ key, label, selected: key === block })),
              }),
              onMessage: ({ nativeEvent }) => {
                const { type, data } = JSON.parse(nativeEvent.data);
                if (type === 'bytebookKeyboardAccessory' && typeof data === 'string' && (data === 'link' || isBlockType(data))) {
                  sendCommand(data);
                }
              },
              onOpenWindow: ({ nativeEvent: { targetUrl } }) => {
                if (/^https?:\/\//i.test(targetUrl)) void Linking.openURL(targetUrl).catch(console.warn);
              },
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
  const { backgroundColor } = useResolveClassNames('bg-zinc-50 dark:bg-zinc-900');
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

