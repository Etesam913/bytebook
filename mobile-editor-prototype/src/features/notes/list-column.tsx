import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useRailInset } from './list-shell';

// Room for the search control that floats over the end of a list.
export const listEndPadding = { paddingBottom: 72 };

// Centres content in a readable column, clear of the rail, inside a full-width list.
export function ListColumn({ children }: { children: ReactNode }) {
  const railInset = useRailInset();
  return (
    <View style={{ paddingRight: railInset }}>
      <View className="mx-auto w-full max-w-2xl px-5">{children}</View>
    </View>
  );
}

// The line a list shows when it has nothing in it.
export function ListMessage({ children }: { children: string }) {
  return (
    <ListColumn>
      <Text className="py-8 text-center text-zinc-600 dark:text-zinc-400">
        {children}
      </Text>
    </ListColumn>
  );
}
