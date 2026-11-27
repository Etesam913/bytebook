import { Button } from 'react-aria-components/Button';
import type { ReactNode } from 'react';
import { Gear } from '@/icons/gear';
import { useOpenSettingsDialog } from '@hooks/dialogs';
import { isFullscreenAtom } from '@/atoms';
import { useAtomValue } from 'jotai';
import { cn } from '@utils/string-formatting';
import { Tooltip } from '@components/tooltip';

export function SettingsButton({
  endIndicator,
  tooltip,
}: {
  endIndicator?: ReactNode;
  tooltip?: string;
}) {
  const openSettings = useOpenSettingsDialog();
  const isFullscreen = useAtomValue(isFullscreenAtom);

  const button = (
    <Button
      onPress={openSettings}
      className={cn(
        'flex w-full gap-1 items-center hover:bg-zinc-100 dark:hover:bg-zinc-650 p-1 pl-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-(--accent-color)',
        !isFullscreen && 'rounded-bl-2xl'
      )}
    >
      <Gear /> Settings
      {endIndicator}
    </Button>
  );

  return tooltip ? (
    <Tooltip content={tooltip} placement="right">
      {button}
    </Tooltip>
  ) : (
    button
  );
}
