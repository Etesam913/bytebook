import {
  Button,
  Host,
  NavigationStack,
  RNHostView,
  Toolbar,
  ToolbarItem,
  ZStack,
  useNativeState,
} from '@expo/ui/swift-ui';
import {
  containerBackground,
  ignoreSafeArea,
  labelStyle,
  navigationBarTitleDisplayMode,
  navigationTitle,
  searchable,
} from '@expo/ui/swift-ui/modifiers';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { View } from 'react-native';
import { useResolveClassNames, withUniwind } from 'uniwind';

const StyledHost = withUniwind(Host);

export type ToolbarSearch = {
  prompt: string;
  onChange: (text: string) => void;
  // Change it to empty the field from JavaScript.
  resetKey?: number;
};

// iOS only. Native toolbar items let the system place them, e.g. in the iPhone Duo's rail.
export function ToolbarScreen({
  items,
  title,
  search,
  extendUnderRail = false,
  children,
}: {
  items: ReactNode;
  title?: string;
  // Adds the system search field, placed by the system like the items.
  search?: ToolbarSearch;
  // Lets content reach the trailing screen edge, behind the toolbar items.
  extendUnderRail?: boolean;
  children: ReactNode;
}) {
  const { backgroundColor } = useResolveClassNames(
    'bg-zinc-50 dark:bg-zinc-900'
  );
  const query = useNativeState('');
  const resetKey = search?.resetKey;
  useEffect(() => {
    if (resetKey !== undefined) query.set('');
  }, [query, resetKey]);

  return (
    <StyledHost className="flex-1 bg-zinc-50 dark:bg-zinc-900">
      <NavigationStack>
        <Toolbar
          modifiers={[
            navigationBarTitleDisplayMode('inline'),
            ...(title ? [navigationTitle(title)] : []),
            ...(search
              ? [
                  searchable(query, {
                    prompt: search.prompt,
                    onChange: search.onChange,
                  }),
                ]
              : []),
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
