import { useState } from 'react';
import type {
  EditorAction,
  EditorCommand,
  EditorSelectionState,
} from './editor-bridge';
import { EditorShell } from './host/editor-shell';
import { EditorWebView } from './host/editor-webview';

export function NoteEditor() {
  const [selection, setSelection] = useState<EditorSelectionState>({
    block: 'paragraph',
    formats: [],
  });
  const [command, setCommand] = useState<EditorCommand | null>(null);

  function sendCommand(action: EditorAction) {
    setCommand((previous) => ({ ...action, id: (previous?.id ?? 0) + 1 }));
  }

  async function onSelectionChange(value: EditorSelectionState) {
    setSelection(value);
  }

  return (
    <EditorShell
      block={selection.block}
      sendCommand={(action) => sendCommand({ action })}
    >
      <EditorWebView
        selection={selection}
        command={command}
        onSelectionChange={onSelectionChange}
        sendCommand={sendCommand}
      />
    </EditorShell>
  );
}
