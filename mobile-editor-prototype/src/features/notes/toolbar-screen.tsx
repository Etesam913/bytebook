import {
  Button,
  Host,
  NavigationStack,
  RNHostView,
  Toolbar,
  ToolbarItem,
  ZStack,
} from '@expo/ui/swift-ui';
import {
  containerBackground,
  ignoreSafeArea,
  labelStyle,
  navigationBarTitleDisplayMode,
} from '@expo/ui/swift-ui/modifiers';
import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';
import { useResolveClassNames, withUniwind } from 'uniwind';

const StyledHost = withUniwind(Host);

// iOS only. Native toolbar items let the system place them, e.g. in the iPhone Duo's rail.
export function ToolbarScreen({
  items,
  extendUnderRail = false,
  children,
}: {
  items: ReactNode;
  // Lets content reach the trailing screen edge, behind the toolbar items.
  extendUnderRail?: boolean;
  children: ReactNode;
}) {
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
          {/* RNHostView takes no modifiers, so a wrapper carries the safe-area one. */}
          <ZStack
            modifiers={
              extendUnderRail
                ? [ignoreSafeArea({ regions: 'container', edges: 'trailing' })]
                : undefined
            }
          >
            <RNHostView>
              <View className="flex-1 bg-zinc-50 dark:bg-zinc-900">
                {children}
              </View>
            </RNHostView>
          </ZStack>
          <Toolbar.Content>{items}</Toolbar.Content>
        </Toolbar>
      </NavigationStack>
    </StyledHost>
  );
}

export function ToolbarButton({
  label,
  systemImage,
  onPress,
  ...item
}: Pick<ComponentProps<typeof Button>, 'systemImage'> &
  Omit<ComponentProps<typeof ToolbarItem>, 'children'> & {
    label: string;
    onPress: () => void;
  }) {
  return (
    <ToolbarItem {...item}>
      <Button
        label={label}
        systemImage={systemImage}
        modifiers={[labelStyle('iconOnly')]}
        onPress={onPress}
      />
    </ToolbarItem>
  );
}
