import type { ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { AppMotionProvider } from '@components/motion-provider';
import {
  Menu,
  MenuItem,
  type MenuItemProps,
  type MenuProps,
  Popover,
  type PopoverProps,
} from 'react-aria-components/Menu';
import { cn } from '@utils/string-formatting';

// Shared with Dropdown, whose ListBox mirrors the menu's look.
export const MENU_LIST_CLASSES =
  'flex flex-col overflow-y-auto overflow-x-hidden px-[0.28125rem] py-1.5 gap-0.5 outline-hidden text-sm';

export function getMenuItemClasses({
  isFocused,
  isSelected,
}: {
  isFocused: boolean;
  isSelected: boolean;
}) {
  return cn(
    'outline-hidden focus-visible:ring-0 rounded-lg w-full px-2 py-0.5 text-left whitespace-nowrap text-nowrap text-ellipsis overflow-hidden flex cursor-default',
    isFocused && 'bg-(--accent-color) text-white',
    !isFocused && isSelected && 'bg-zinc-150 dark:bg-zinc-600'
  );
}

const SPRING_TRANSITION = {
  type: 'spring',
  damping: 22,
  stiffness: 200,
} as const;

/** Animated popover container for menu content, opened with a spring height animation. */
export function AppMenuPopover({
  className,
  children,
  ...props
}: PopoverProps & { children: ReactNode }) {
  const reduceMotion = useReducedMotion();

  return (
    <Popover
      {...props}
      className={({ isEntering, isExiting }) =>
        cn(
          'rounded-xl border-[0.078125rem] border-zinc-300 bg-zinc-50/95 shadow-xl dark:border-zinc-600 dark:bg-zinc-700/92.5 overflow-hidden',
          // CSS opacity transition keeps Popover mounted during exit
          'transition-opacity',
          (isEntering || isExiting) && 'duration-500',
          isExiting && 'opacity-0',
          className
        )
      }
    >
      {({ isExiting }) => (
        <AppMotionProvider>
          <m.div
            initial={reduceMotion ? false : { height: 0 }}
            animate={{
              height: isExiting ? 0 : 'auto',
              transition: reduceMotion ? { duration: 0 } : SPRING_TRANSITION,
            }}
          >
            {children}
          </m.div>
        </AppMotionProvider>
      )}
    </Popover>
  );
}

/** Styled menu list that holds `AppMenuItem` children. Renders inside an `AppMenuPopover`. */
export function AppMenu<T extends object>({
  className,
  ...props
}: MenuProps<T>) {
  return <Menu {...props} className={cn(MENU_LIST_CLASSES, className)} />;
}

/** A single menu option with focus and selection styling. */
export function AppMenuItem({
  className,
  ...props
}: MenuItemProps & { children?: ReactNode }) {
  return (
    <MenuItem
      {...props}
      className={(state) =>
        cn(
          getMenuItemClasses(state),
          typeof className === 'string' ? className : undefined
        )
      }
    />
  );
}
