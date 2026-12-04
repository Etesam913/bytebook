import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { easingFunctions } from '@/animations';
import { cn } from '@utils/string-formatting';

// Animated error text that expands/collapses smoothly to its natural height.
export function DialogErrorText({
  errorText,
  className,
}: {
  errorText: string;
  className?: string;
}) {
  return (
    <AnimatePresence>
      {errorText.length > 0 && (
        <m.div
          initial={{ height: 0, opacity: 0 }}
          animate={{
            height: 'auto',
            opacity: 1,
            transition: { type: 'spring' },
          }}
          exit={{
            height: 0,
            opacity: 0,
            transition: { ease: easingFunctions['ease-out-cubic'] },
          }}
          className={cn(
            'overflow-hidden text-red-500 text-[0.85rem] text-left',
            className
          )}
        >
          <p role="alert" className="pt-2">
            {errorText}
          </p>
        </m.div>
      )}
    </AnimatePresence>
  );
}
