import { lazy, Suspense, useState } from 'react';
import { AppIconButton } from '@components/buttons';
import { CircleInfo } from '@/icons/circle-info';

const SearchHelpPopoverContent = lazy(() =>
  import('./popover-content').then((module) => ({
    default: module.SearchHelpPopoverContent,
  }))
);

export function SearchHelpPopover({
  includeTypeSection = true,
  ariaLabel,
  placement = 'bottom',
}: {
  includeTypeSection?: boolean;
  ariaLabel: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}) {
  const [activation, setActivation] = useState<'idle' | 'hover' | 'click'>(
    'idle'
  );

  const fallbackButton = (
    <AppIconButton
      aria-label={ariaLabel}
      onHoverStart={() =>
        setActivation((prev) => (prev === 'idle' ? 'hover' : prev))
      }
      onFocus={() =>
        setActivation((prev) => (prev === 'idle' ? 'hover' : prev))
      }
      onPress={() => setActivation('click')}
      className="p-0.5 text-zinc-500 dark:text-zinc-400"
    >
      <CircleInfo width="0.875rem" height="0.875rem" />
    </AppIconButton>
  );

  if (activation === 'idle') {
    return fallbackButton;
  }

  return (
    <Suspense fallback={fallbackButton}>
      <SearchHelpPopoverContent
        includeTypeSection={includeTypeSection}
        ariaLabel={ariaLabel}
        placement={placement}
        initialOpen={activation === 'click'}
      />
    </Suspense>
  );
}
