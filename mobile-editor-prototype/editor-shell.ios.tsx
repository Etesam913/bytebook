import { Button, Host, Menu, NavigationStack, RNHostView, Toolbar, ToolbarItem } from '@expo/ui/swift-ui';
import { labelStyle, navigationBarTitleDisplayMode } from '@expo/ui/swift-ui/modifiers';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { blockOptions, type BlockType, type EditorCommand } from './block-types';

export function EditorShell({ block, sendCommand, children }: { block: BlockType; sendCommand: (action: Exclude<EditorCommand['action'], 'format'>) => void; children: ReactNode }) {
  return (
    <Host style={{ flex: 1 }}>
      <NavigationStack>
        <Toolbar modifiers={[navigationBarTitleDisplayMode('inline')]}>
          <RNHostView>
            <View style={{ flex: 1, backgroundColor: '#f8f7f4' }}>{children}</View>
          </RNHostView>
          <Toolbar.Content>
            <ToolbarItem placement="primaryAction" visibilityPriority="high">
              <Menu label={`Block style: ${blockOptions.find(([value]) => value === block)?.[1]}`} systemImage="textformat" modifiers={[labelStyle('iconOnly')]}>
                {blockOptions.map(([value, label]) => (
                  <Button key={value} label={label} systemImage={value === block ? 'checkmark' : undefined} onPress={() => sendCommand(value)} />
                ))}
              </Menu>
            </ToolbarItem>
            <ToolbarItem placement="primaryAction" visibilityPriority="high">
              <Button label="Undo" systemImage="arrow.uturn.backward" modifiers={[labelStyle('iconOnly')]} onPress={() => sendCommand('undo')} />
            </ToolbarItem>
            <ToolbarItem placement="primaryAction" visibilityPriority="high">
              <Button label="Redo" systemImage="arrow.uturn.forward" modifiers={[labelStyle('iconOnly')]} onPress={() => sendCommand('redo')} />
            </ToolbarItem>
          </Toolbar.Content>
        </Toolbar>
      </NavigationStack>
    </Host>
  );
}
