import { useAtomValue, useStore } from 'jotai';
import { MotionIconButton } from '@components/buttons';
import { getDefaultButtonVariants } from '@/animations';
import { isFileMaximizedAtom } from '@/atoms';
import { SidebarRightCollapse } from '@/icons/sidebar-right-collapse';
import { Tooltip } from '@components/tooltip';
import {
  toggleFileMaximized,
  type SlideAnimationControls,
} from '@hooks/file-maximize';
import { cn } from '@utils/string-formatting';

export function MaximizeNoteButton({
  animationControls,
  disabled,
}: {
  animationControls: SlideAnimationControls;
  disabled?: boolean;
}) {
  const isFileMaximized = useAtomValue(isFileMaximizedAtom);
  const store = useStore();

  return (
    <Tooltip
      content={isFileMaximized ? 'Minimize' : 'Maximize'}
      shortcut="⌘S"
      placement="bottom"
    >
      <MotionIconButton
        aria-label={isFileMaximized ? 'Minimize note' : 'Maximize note'}
        onPress={() => toggleFileMaximized(store, animationControls)}
        {...getDefaultButtonVariants({ disabled: disabled ?? false })}
        isDisabled={disabled ?? false}
        type="button"
      >
        <SidebarRightCollapse
          strokeWidth={1.75}
          className={cn(
            'will-change-transform transition-transform duration-200 ease-out motion-reduce:transition-none',
            isFileMaximized && 'rotate-180'
          )}
        />
      </MotionIconButton>
    </Tooltip>
  );
}
