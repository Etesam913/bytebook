import { useProjectSettingsQuery } from '@hooks/project-settings';
import { useAtomValue } from 'jotai';
import type { Key } from 'react-aria-components';
import { Button } from 'react-aria-components/Button';
import { MenuTrigger } from 'react-aria-components/Menu';
import { isFullscreenAtom, isFileMaximizedAtom } from '@/atoms';
import { MaximizeNoteButton } from '@components/buttons/maximize-note';
import { AppMenu, AppMenuItem, AppMenuPopover } from '@components/menu';
import { Tooltip } from '@components/tooltip';
import { useContextMenuItems } from '@components/context-menu/items';
import { HorizontalDots } from '@/icons/horizontal-dots';
import { cn } from '@utils/string-formatting';
import { FilePath } from '@utils/path';
import type { LegacyAnimationControls } from 'motion/react';
import { useToggleSidebarEvent } from '@hooks/file-maximize';
import { MediaMetadata } from '@components/note-renderer/media-metadata';

export function NonMarkdownToolbar({
  animationControls,
  filePath,
}: {
  animationControls: LegacyAnimationControls;
  filePath: FilePath;
}) {
  const isFullscreen = useAtomValue(isFullscreenAtom);
  const isFileMaximized = useAtomValue(isFileMaximizedAtom);
  const {
    data: { pinnedNotes },
  } = useProjectSettingsQuery();

  const isPinned = pinnedNotes.has(filePath.fullPath);

  const { revealInFinder, pin, editTags, moveToTrash } = useContextMenuItems();

  useToggleSidebarEvent(animationControls);

  const items = [
    revealInFinder({ path: filePath }),
    pin({ paths: [filePath.fullPath], shouldPin: !isPinned, kind: 'note' }),
    editTags({ filePaths: [filePath.fullPath] }),
    moveToTrash({ paths: [filePath.fullPath] }),
  ];

  function handleAction(key: Key) {
    items.find((item) => item.value === key)?.onChange?.();
  }

  return (
    <header
      className={cn(
        'flex w-full min-w-0 h-(--app-header-height) shrink-0 items-center gap-3 border-b pr-2 border-zinc-200 dark:border-b-zinc-700 whitespace-nowrap text-xs',
        isFileMaximized && !isFullscreen && 'pl-23!'
      )}
    >
      <MaximizeNoteButton animationControls={animationControls} />
      <MediaMetadata filePath={filePath} path={filePath.encodedFileUrl} />
      <div className="flex flex-col ml-auto">
        <MenuTrigger>
          <Tooltip content="Note settings" placement="left">
            <Button
              aria-label="Note settings menu"
              className={({ isHovered, isPressed }) =>
                cn(
                  'bg-transparent border-0 focus-visible:bg-zinc-100 dark:focus-visible:bg-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 aria-expanded:bg-zinc-100 dark:aria-expanded:bg-zinc-700 rounded-md h-auto p-1.5 disabled:opacity-30 will-change-transform outline-hidden focus-visible:ring-2 focus-visible:ring-(--accent-color) transition-transform',
                  !isFullscreen && 'rounded-tr-2xl',
                  isHovered && 'scale-105',
                  isPressed && 'scale-[0.975]'
                )
              }
            >
              <HorizontalDots />
            </Button>
          </Tooltip>
          <AppMenuPopover className="w-40">
            <AppMenu onAction={handleAction}>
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
    </header>
  );
}
