import { MenuView } from '@expo/ui/community/menu';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { blockOptions, isBlockType, type BlockType, type EditorCommand } from './block-types';

export function EditorShell({ block, sendCommand, children }: { block: BlockType; sendCommand: (action: Exclude<EditorCommand['action'], 'format'>) => void; children: ReactNode }) {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.toolbar}>
        {Platform.OS === 'web' ? (
          <select aria-label="Block style" value={block} onChange={(event) => { if (isBlockType(event.target.value)) sendCommand(event.target.value); }} style={styles.webSelect}>
            {blockOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        ) : (
          <MenuView
            actions={blockOptions.map(([value, label]) => ({ id: value, title: label, state: value === block ? 'on' : 'off' }))}
            onPressAction={({ nativeEvent }) => { if (isBlockType(nativeEvent.event)) sendCommand(nativeEvent.event); }}
          >
            <View style={styles.menuTrigger} accessibilityLabel="Block style">
              <Text style={styles.menuText}>{blockOptions.find(([value]) => value === block)?.[1]}</Text>
              <Text style={styles.menuText}>⌄</Text>
            </View>
          </MenuView>
        )}
        <View style={styles.history}>
          <Pressable accessibilityRole="button" accessibilityLabel="Undo" onPress={() => sendCommand('undo')} style={styles.historyButton}><Text style={styles.historyText}>↶</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Redo" onPress={() => sendCommand('redo')} style={styles.historyButton}><Text style={styles.historyText}>↷</Text></Pressable>
        </View>
      </View>
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f7f4' },
  content: { flex: 1 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#d6d3d1' },
  menuTrigger: { minHeight: 44, minWidth: 144, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  menuText: { color: '#20201e', fontSize: 14, fontWeight: '500' },
  webSelect: { minHeight: 44, minWidth: 144, backgroundColor: 'transparent', borderWidth: 0, fontSize: 14 },
  history: { flexDirection: 'row', gap: 4 },
  historyButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  historyText: { color: '#20201e', fontSize: 22 },
});
