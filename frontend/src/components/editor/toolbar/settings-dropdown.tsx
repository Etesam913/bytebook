import { lazy, Suspense, useState } from 'react';
import { useAtomValue } from 'jotai';
import { Button } from 'react-aria-components/Button';
import { isFullscreenAtom } from '@/atoms';
import { HorizontalDots } from '@/icons/horizontal-dots';
import type { Frontmatter } from '@/types';
import { Tooltip } from '@components/tooltip';
import type { FilePath } from '@utils/path';
import { cn } from '@utils/string-formatting';

let menuModulePromise: Promise<{
  default: typeof import('./settings-dropdown-menu').SettingsDropdownMenu;
}> | null = null;

function loadSettingsDropdownMenu() {
  menuModulePromise ??= import('./settings-dropdown-menu').then((module) => ({
    default: module.SettingsDropdownMenu,
  }));
  return menuModulePromise;
}

const LazySettingsDropdownMenu = lazy(loadSettingsDropdownMenu);

export function SettingsDropdown({
  filePath,
  frontmatter,
}: {
  filePath: FilePath;
  frontmatter: Frontmatter;
}) {
  const isFullscreen = useAtomValue(isFullscreenAtom);
  const [isActivated, setIsActivated] = useState(false);

  function preload() {
    void loadSettingsDropdownMenu();
  }

  const staticTrigger = (
    <div
      className="ml-auto flex flex-col"
      onPointerEnter={preload}
      onFocus={preload}
    >
      <Tooltip content="Note settings" placement="left" delay={{ open: 50 }}>
        <Button
          aria-label="Note settings menu"
          aria-haspopup="menu"
          aria-expanded={false}
          onPress={() => setIsActivated(true)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setIsActivated(true);
            }
          }}
          className={({ isHovered, isPressed }) =>
            cn(
              'bg-transparent border-0 focus-visible:bg-zinc-100 dark:focus-visible:bg-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-md h-auto p-1.5 disabled:opacity-30 will-change-transform outline-hidden focus-visible:ring-2 focus-visible:ring-(--accent-color) transition-transform motion-reduce:transition-none',
              !isFullscreen && 'rounded-tr-xl',
              isHovered && 'scale-105',
              isPressed && 'scale-[0.975]'
            )
          }
        >
          <HorizontalDots />
        </Button>
      </Tooltip>
    </div>
  );

  if (!isActivated) {
    return staticTrigger;
  }

  return (
    <Suspense fallback={staticTrigger}>
      <LazySettingsDropdownMenu
        filePath={filePath}
        frontmatter={frontmatter}
        defaultOpen
      />
    </Suspense>
  );
}
