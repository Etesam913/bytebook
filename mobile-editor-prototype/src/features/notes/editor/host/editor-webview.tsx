import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useResolveClassNames } from 'uniwind';
import Editor from '../dom/editor';
import type {
  EditorAction,
  EditorCommand,
  EditorSelectionState,
} from '../editor-bridge';
import { getWebViewOptions } from './webview-options';

export function EditorWebView({
  selection,
  command,
  onSelectionChange,
  sendCommand,
}: {
  selection: EditorSelectionState;
  command: EditorCommand | null;
  onSelectionChange: (selection: EditorSelectionState) => Promise<void>;
  sendCommand: (action: EditorAction) => void;
}) {
  const { backgroundColor } = useResolveClassNames(
    'bg-zinc-50 dark:bg-zinc-900'
  );
  const [editorSize, setEditorSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  return (
    <View
      className="flex-1"
      onLayout={({
        nativeEvent: {
          layout: { width, height },
        },
      }) => {
        if (width <= 0 || height <= 0) return;
        setEditorSize((current) =>
          current?.width === width && current.height === height
            ? current
            : { width, height }
        );
      }}
    >
      {editorSize && (
        <Editor
          dom={{
            style: { ...editorSize, backgroundColor },
            containerStyle: editorSize,
            useExpoDOMWebView: false,
            ...getWebViewOptions({ selection, sendCommand }),
          }}
          command={command}
          onSelectionChange={onSelectionChange}
          nativeSelectionMenu={Platform.OS === 'ios'}
        />
      )}
    </View>
  );
}
