import { omitUndefined } from '@utils/optional';
import { Loader } from '@/icons/loader';

export function RouteFallback({
  height,
  width,
  className,
}: {
  height?: string;
  width?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Loading…"
      className="grow flex flex-1 h-full items-center justify-center motion-safe:animate-[bb-fade-in_200ms_ease-out_500ms_both]"
    >
      <div className="motion-safe:animate-pulse text-gray-500 dark:text-zinc-400">
        <Loader {...omitUndefined({ height, width, className })} />
      </div>
    </div>
  );
}
