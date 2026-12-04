import { useNoteActions } from '../hooks/note-actions';
import { useAtomValue } from 'jotai';
import type { Key } from 'react-aria-components';
import { Button } from 'react-aria-components/Button';
import { MenuTrigger } from 'react-aria-components/Menu';
import { isFullscreenAtom } from '@/atoms';
import { HorizontalDots } from '@/icons/horizontal-dots';
import { Table } from '@/icons/table';
import {
  ICON_PROPS,
  MenuItemLabel,
  useContextMenuItems,
} from '@components/context-menu/items';
import { AppMenu, AppMenuItem, AppMenuPopover } from '@components/menu';
import type { DropdownItem, Frontmatter } from '@/types';
import { Tooltip } from '@components/tooltip';
import type { FilePath } from '@utils/path';
import { cn } from '@utils/string-formatting';

export function SettingsDropdownMenu({
  filePath,
  frontmatter,
  defaultOpen = false,
}: {
  filePath: FilePath;
  frontmatter: Frontmatter;
  defaultOpen?: boolean;
}) {
  const isFullscreen = useAtomValue(isFullscreenAtom);
  const { isPinned, isTocVisible, handleAction } = useNoteActions({
    filePath,
    frontmatter,
  });
  const { openInNewWindow, revealInFinder, pin, editTags, moveToTrash } =
    useContextMenuItems();

  const tocAction = isTocVisible
    ? 'hide-table-of-contents'
    : 'show-table-of-contents';
  const items: DropdownItem[] = [
    openInNewWindow({ path: filePath }),
    revealInFinder({ path: filePath }),
    pin({ paths: [filePath.fullPath], shouldPin: !isPinned, kind: 'note' }),
    editTags({ filePaths: [filePath.fullPath] }),
    {
      value: tocAction,
      textValue: isTocVisible
        ? 'Hide Table of Contents'
        : 'Show Table of Contents',
      label: (
        <MenuItemLabel icon={<Table {...ICON_PROPS} />}>
          {isTocVisible ? 'Hide Table of Contents' : 'Show Table of Contents'}
        </MenuItemLabel>
      ),
      onChange: () => handleAction(tocAction),
    },
    moveToTrash({ paths: [filePath.fullPath] }),
  ];

  function handleMenuAction(key: Key) {
    items.find((item) => item.value === key)?.onChange?.();
  }

  return (
    <div className="ml-auto flex flex-col">
      <MenuTrigger defaultOpen={defaultOpen}>
        <Tooltip content="Note settings" placement="left" delay={{ open: 50 }}>
          <Button
            aria-label="Note settings menu"
            className={({ isHovered, isPressed }) =>
              cn(
                'bg-transparent border-0 focus-visible:bg-zinc-100 dark:focus-visible:bg-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 aria-expanded:bg-zinc-100 dark:aria-expanded:bg-zinc-700 rounded-md h-auto p-1.5 disabled:opacity-30 will-change-transform outline-hidden focus-visible:ring-2 focus-visible:ring-(--accent-color) transition-transform',
                !isFullscreen && 'rounded-tr-xl',
                isHovered && 'scale-105',
                isPressed && 'scale-[0.975]'
              )
            }
          >
            <HorizontalDots />
          </Button>
        </Tooltip>
        <AppMenuPopover className="w-60">
          <AppMenu onAction={handleMenuAction}>
            {items.map((item) => (
              <AppMenuItem
                key={item.value}
                id={item.value}
                textValue={item.textValue}
              >
                {item.label}
              </AppMenuItem>
            ))}
          </AppMenu>
        </AppMenuPopover>
      </MenuTrigger>
    </div>
  );
}
