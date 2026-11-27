import { omitUndefined } from '@utils/optional';
import { motion } from 'motion/react';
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
    <motion.div
      role="status"
      aria-label="Loading…"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.5 }}
      className="grow flex flex-1 h-full items-center justify-center"
    >
      <div className="motion-safe:animate-pulse text-gray-500 dark:text-zinc-400">
        <Loader {...omitUndefined({ height, width, className })} />
      </div>
    </motion.div>
  );
}
