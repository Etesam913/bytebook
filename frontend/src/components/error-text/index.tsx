import { type ReactNode } from 'react';
import { MotionButton } from '@components/buttons';
import { cn } from '@utils/string-formatting';

export function ErrorText({
  message,
  onRetry,
  icon,
  className = '',
}: {
  message: string;
  onRetry: () => void;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'text-center text-xs my-3 flex flex-col text-balance gap-2',
        className
      )}
    >
      <p role="alert" className="text-red-500">
        {message}
      </p>
      <MotionButton
        scale={{ hover: 1.025, press: 0.975 }}
        className="flex mx-auto"
        onPress={onRetry}
      >
        <span>Retry</span> {icon}
      </MotionButton>
    </div>
  );
}
