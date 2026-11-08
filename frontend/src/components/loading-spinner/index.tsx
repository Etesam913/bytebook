import { omitUndefined } from '@utils/optional';
import { Loader } from '@/icons/loader';

export function LoadingSpinner({
  height,
  width,
  className,
}: {
  height?: string;
  width?: string;
  className?: string;
}) {
  return (
    <div className="animate-pulse text-gray-500 dark:text-zinc-400">
      <Loader {...omitUndefined({ height, width, className })} />
    </div>
  );
}
