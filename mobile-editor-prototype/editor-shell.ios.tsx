import { Button, Host, Menu, NavigationStack, RNHostView, Toolbar, ToolbarItem } from '@expo/ui/swift-ui';
import { labelStyle, navigationBarTitleDisplayMode } from '@expo/ui/swift-ui/modifiers';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { withUniwind } from 'uniwind';
import { blockOptions, type BlockType, type EditorCommand } from './block-types';
import { NoteTitle } from './note-title';

const StyledHost = withUniwind(Host);

export function EditorShell({ block, sendCommand, children }: { block: BlockType; sendCommand: (action: Exclude<EditorCommand['action'], 'format'>) => void; children: ReactNode }) {
  const [contentReady, setContentReady] = useState(false);
  return (
    <StyledHost className="flex-1">
      <NavigationStack>
        <Toolbar modifiers={[navigationBarTitleDisplayMode('inline')]}>
          <RNHostView>
            <View className="flex-1 bg-white dark:bg-black" onLayout={({ nativeEvent }) => { if (nativeEvent.layout.width > 0 && nativeEvent.layout.height > 0) setContentReady(true); }}>
              {contentReady && children}
            </View>
          </RNHostView>
          <Toolbar.Content>
            {/* The principal slot receives remaining toolbar width and shares the system status row. */}
            <ToolbarItem placement="principal" sharedBackgroundHidden>
              <RNHostView matchContents={{ vertical: true }}>
                <View className="h-11 flex-row items-center"><NoteTitle /></View>
              </RNHostView>
            </ToolbarItem>
            <ToolbarItem placement="topBarLeading"><Button label="Back" systemImage="chevron.left" modifiers={[labelStyle('iconOnly')]} onPress={() => {}} /></ToolbarItem>
            <ToolbarItem placement="primaryAction" visibilityPriority="high">
              <Menu label={`Block style: ${blockOptions.find(([value]) => value === block)?.[1]}`} systemImage="textformat" modifiers={[labelStyle('iconOnly')]}>
                {blockOptions.map(([value, label]) => <Button key={value} label={label} systemImage={value === block ? 'checkmark' : undefined} onPress={() => sendCommand(value)} />)}
              </Menu>
            </ToolbarItem>
            <ToolbarItem placement="primaryAction" visibilityPriority="high"><Button label="Undo" systemImage="arrow.uturn.backward" modifiers={[labelStyle('iconOnly')]} onPress={() => sendCommand('undo')} /></ToolbarItem>
            <ToolbarItem placement="primaryAction" visibilityPriority="high"><Button label="Redo" systemImage="arrow.uturn.forward" modifiers={[labelStyle('iconOnly')]} onPress={() => sendCommand('redo')} /></ToolbarItem>
          </Toolbar.Content>
        </Toolbar>
      </NavigationStack>
    </StyledHost>
  );
}
