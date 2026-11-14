import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ToolbarButton, ToolbarScreen } from '../../toolbar-screen';
import type { BlockType, EditorAction } from '../editor-bridge';
import { NoteTitle } from './note-title';

export function EditorShell({
  title,
  onTitleChange,
  onBack,
  onEditTags,
  sendCommand,
  children,
}: {
  block: BlockType;
  title: string;
  onTitleChange: (value: string) => void;
  onBack: () => void;
  onEditTags: () => void;
  sendCommand: (action: Exclude<EditorAction['action'], 'format'>) => void;
  children: ReactNode;
}) {
  const [contentReady, setContentReady] = useState(false);
  return (
    <ToolbarScreen
      items={
        <>
          <ToolbarButton
            placement="topBarLeading"
            label="Back"
            systemImage="chevron.left"
            onPress={onBack}
          />
          <ToolbarButton
            placement="primaryAction"
            visibilityPriority="high"
            label="Undo"
            systemImage="arrow.uturn.backward"
            onPress={() => sendCommand('undo')}
          />
          <ToolbarButton
            placement="primaryAction"
            visibilityPriority="high"
            label="Redo"
            systemImage="arrow.uturn.forward"
            onPress={() => sendCommand('redo')}
          />
          <ToolbarButton
            placement="primaryAction"
            label="Edit Tags"
            systemImage="tag"
            onPress={onEditTags}
          />
        </>
      }
    >
      <View
        className="flex-1"
        onLayout={({ nativeEvent: { layout } }) => {
          if (layout.width > 0 && layout.height > 0) setContentReady(true);
        }}
      >
        {/* In content, since the iPhone Duo's rail has no title slot. */}
        <View className="h-11 flex-row items-center px-5">
          <NoteTitle title={title} onTitleChange={onTitleChange} />
        </View>
        {contentReady && children}
      </View>
    </ToolbarScreen>
  );
}
