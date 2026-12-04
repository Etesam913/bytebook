import { type ReactNode, Suspense, useState } from 'react';
import { Button } from 'react-aria-components/Button';
import {
  Disclosure,
  DisclosurePanel,
  Heading,
} from 'react-aria-components/Disclosure';
import { ChevronDown } from '@/icons/chevron-down';
import { cn } from '@utils/string-formatting';

// Collapsed-by-default section under the note body. Omit count while it is loading.
export function CollapsibleSection({
  title,
  count,
  testId,
  children,
}: {
  title: string;
  count: number | undefined;
  testId?: string;
  children: ReactNode | (() => ReactNode);
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasExpanded, setHasExpanded] = useState(false);

  function handleExpandedChange(next: boolean) {
    setIsExpanded(next);
    if (next) setHasExpanded(true);
  }

  return (
    <div
      data-testid={testId}
      className="group mt-2 pt-1 border-t border-gray-200 dark:border-gray-600"
    >
      <Disclosure
        isExpanded={isExpanded}
        onExpandedChange={handleExpandedChange}
      >
        <Heading level={2} className="m-0 text-xs">
          <Button
            slot="trigger"
            className={cn(
              'flex w-full items-center gap-1.5 py-1.5 text-zinc-500 dark:text-zinc-300',
              'hover:text-zinc-700 dark:hover:text-zinc-100',
              'rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-(--accent-color)'
            )}
          >
            <span
              className={cn(
                'flex will-change-transform motion-safe:transition-transform motion-safe:duration-200',
                isExpanded ? 'rotate-0' : '-rotate-90'
              )}
            >
              <ChevronDown width={12} height={12} strokeWidth={2.5} />
            </span>
            <span>
              {title}
              {count !== undefined && ` (${count})`}
            </span>
          </Button>
        </Heading>
        <DisclosurePanel className="h-(--disclosure-panel-height) overflow-clip text-xs motion-safe:transition-[height] motion-safe:duration-200">
          {typeof children === 'function' ? (
            hasExpanded ? (
              <Suspense fallback={null}>{children()}</Suspense>
            ) : null
          ) : (
            children
          )}
        </DisclosurePanel>
      </Disclosure>
    </div>
  );
}
