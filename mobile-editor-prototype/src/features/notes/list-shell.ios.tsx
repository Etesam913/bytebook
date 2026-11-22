import { Button, Menu, ToolbarItem } from '@expo/ui/swift-ui';
import { labelStyle } from '@expo/ui/swift-ui/modifiers';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ListShellProps } from './list-shell';
import { ToolbarButton, ToolbarScreen } from './toolbar-screen';

export function ListShell({
  onBack,
  search,
  onNewNote,
  onNewFolder,
  onSignOut,
  children,
}: ListShellProps) {
  return (
    <ToolbarScreen
      extendUnderRail
      search={search}
      items={
        <>
          {onBack && (
            <ToolbarButton
              placement="topBarLeading"
              label="Back"
              systemImage="chevron.left"
              onPress={onBack}
            />
          )}
          <ToolbarItem placement="primaryAction">
            <Menu
              label="Add"
              systemImage="plus"
              modifiers={[labelStyle('iconOnly')]}
            >
              <Button
                label="New Note"
                systemImage="square.and.pencil"
                onPress={onNewNote}
              />
              {onNewFolder && (
                <Button
                  label="New Folder"
                  systemImage="folder.badge.plus"
                  onPress={onNewFolder}
                />
              )}
              <Button
                label="Sign Out"
                systemImage="rectangle.portrait.and.arrow.right"
                onPress={onSignOut}
              />
            </Menu>
          </ToolbarItem>
        </>
      }
    >
      {children}
    </ToolbarScreen>
  );
}

// The list runs under the rail, so its rows keep clear of it with this inset.
export function useRailInset() {
  return useSafeAreaInsets().right;
}
