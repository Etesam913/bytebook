import {
  Button,
  Host,
  NavigationStack,
  RNHostView,
  Toolbar,
  ToolbarItem,
} from '@expo/ui/swift-ui';
import {
  containerBackground,
  labelStyle,
  navigationBarTitleDisplayMode,
} from '@expo/ui/swift-ui/modifiers';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useResolveClassNames, withUniwind } from 'uniwind';
import type { BlockType, EditorAction } from '../editor-bridge';
import { NoteTitle } from './note-title';

const StyledHost = withUniwind(Host);

export function EditorShell({
  sendCommand,
  children,
}: {
  block: BlockType;
  sendCommand: (action: Exclude<EditorAction['action'], 'format'>) => void;
  children: ReactNode;
}) {
  const [contentReady, setContentReady] = useState(false);
  const { backgroundColor } = useResolveClassNames(
    'bg-zinc-50 dark:bg-zinc-900'
  );
  return (
    <StyledHost className="flex-1 bg-zinc-50 dark:bg-zinc-900">
      <NavigationStack>
        <Toolbar
          modifiers={[
            navigationBarTitleDisplayMode('inline'),
            // Colours the whole stack, including areas the keyboard and safe areas uncover.
            ...(backgroundColor
              ? [containerBackground(backgroundColor, 'navigation')]
              : []),
          ]}
        >
          <RNHostView>
            <View
              className="flex-1 bg-zinc-50 dark:bg-zinc-900"
              onLayout={({ nativeEvent }) => {
                if (
                  nativeEvent.layout.width > 0 &&
                  nativeEvent.layout.height > 0
                )
                  setContentReady(true);
              }}
            >
              {contentReady && children}
            </View>
          </RNHostView>
          <Toolbar.Content>
            {/* The principal slot receives remaining toolbar width and shares the system status row. */}
            <ToolbarItem placement="principal" sharedBackgroundHidden>
              <RNHostView matchContents={{ vertical: true }}>
                <View className="h-11 flex-row items-center">
                  <NoteTitle />
                </View>
              </RNHostView>
            </ToolbarItem>
            <ToolbarItem placement="topBarLeading">
              <Button
                label="Back"
                systemImage="chevron.left"
                modifiers={[labelStyle('iconOnly')]}
                onPress={() => {}}
              />
            </ToolbarItem>
            <ToolbarItem placement="primaryAction" visibilityPriority="high">
              <Button
                label="Undo"
                systemImage="arrow.uturn.backward"
                modifiers={[labelStyle('iconOnly')]}
                onPress={() => sendCommand('undo')}
              />
            </ToolbarItem>
            <ToolbarItem placement="primaryAction" visibilityPriority="high">
              <Button
                label="Redo"
                systemImage="arrow.uturn.forward"
                modifiers={[labelStyle('iconOnly')]}
                onPress={() => sendCommand('redo')}
              />
            </ToolbarItem>
          </Toolbar.Content>
        </Toolbar>
      </NavigationStack>
    </StyledHost>
  );
}
