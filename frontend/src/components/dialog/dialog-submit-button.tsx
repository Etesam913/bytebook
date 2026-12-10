import type { ComponentProps } from 'react';
import { MotionButton } from '@components/buttons';
import { cn } from '@utils/string-formatting';

export function DialogSubmitButton({
  className,
  ...props
}: Omit<ComponentProps<typeof MotionButton>, 'type'>) {
  return (
    <MotionButton
      {...props}
      type="submit"
      className={cn(
        'w-[calc(100%-1.5rem)] mx-auto text-center justify-center',
        className
      )}
    />
  );
}
