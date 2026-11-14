import { MenuView } from '@expo/ui/community/menu';
import type { ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import {
  blockOptions,
  isBlockType,
  type BlockType,
  type EditorAction,
} from '../editor-bridge';
import { NoteTitle } from './note-title';

const StyledSafeAreaView = withUniwind(SafeAreaView);

export function EditorShell({
  block,
  sendCommand,
  children,
}: {
  block: BlockType;
  sendCommand: (action: Exclude<EditorAction['action'], 'format'>) => void;
  children: ReactNode;
}) {
  return (
    <StyledSafeAreaView className="flex-1 bg-zinc-50 dark:bg-zinc-900">
      <View className="flex-row items-center px-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => {}}
          className="h-11 w-11 items-center justify-center"
        >
          <Text className="text-[32px] text-[#20201e] dark:text-stone-100">
            ‹
          </Text>
        </Pressable>
        <NoteTitle />
      </View>
      <View className="flex-row items-center justify-between border-b border-[#d6d3d1] dark:border-stone-700 px-4 py-2">
        {Platform.OS === 'web' ? (
          <select
            aria-label="Block style"
            value={block}
            onChange={(event) => {
              if (isBlockType(event.target.value))
                sendCommand(event.target.value);
            }}
            className="min-h-11 min-w-36 border-0 bg-transparent text-sm"
          >
            {blockOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        ) : (
          <MenuView
            actions={blockOptions.map(([value, label]) => ({
              id: value,
              title: label,
              state: value === block ? 'on' : 'off',
            }))}
            onPressAction={({ nativeEvent }) => {
              if (isBlockType(nativeEvent.event))
                sendCommand(nativeEvent.event);
            }}
          >
            <View
              className="min-h-11 min-w-36 flex-row items-center justify-between gap-4 px-3"
              accessibilityLabel="Block style"
            >
              <Text className="text-sm font-medium text-[#20201e] dark:text-stone-100">
                {blockOptions.find(([value]) => value === block)?.[1]}
              </Text>
              <Text className="text-sm font-medium text-[#20201e] dark:text-stone-100">
                ⌄
              </Text>
            </View>
          </MenuView>
        )}
        <View className="flex-row gap-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo"
            onPress={() => sendCommand('undo')}
            className="h-11 w-11 items-center justify-center"
          >
            <Text className="text-[22px] text-[#20201e] dark:text-stone-100">
              ↶
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Redo"
            onPress={() => sendCommand('redo')}
            className="h-11 w-11 items-center justify-center"
          >
            <Text className="text-[22px] text-[#20201e] dark:text-stone-100">
              ↷
            </Text>
          </Pressable>
        </View>
      </View>
      <View className="flex-1">{children}</View>
    </StyledSafeAreaView>
  );
}
