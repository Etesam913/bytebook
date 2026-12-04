import { lazy, Suspense, useState, type ComponentType } from 'react';
import { Button } from 'react-aria-components/Button';
import { ChevronDown } from '@/icons/chevron-down';
import { omitUndefined } from '@utils/optional';
import { cn } from '@utils/string-formatting';
import { Tooltip } from '@components/tooltip';
import type { DropdownProps } from './dropdown-select';

let dropdownSelectPromise: Promise<{
  default: ComponentType<DropdownProps<string> & { defaultOpen?: boolean }>;
}> | null = null;

function loadDropdownSelect() {
  dropdownSelectPromise ??= import('./dropdown-select').then((module) => ({
    default: module.DropdownSelect as ComponentType<
      DropdownProps<string> & { defaultOpen?: boolean }
    >,
  }));
  return dropdownSelectPromise;
}

const LazyDropdownSelect = lazy(loadDropdownSelect);

export function Dropdown<const Value extends string>(
  props: DropdownProps<Value>
) {
  const {
    items,
    className,
    buttonClassName,
    value,
    disabled,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    disabledTooltipContent,
    id,
  } = props;
  const [isActivated, setIsActivated] = useState(false);

  const selectedItem = items.find((item) => item.value === value) ?? items[0];
  const isSoftDisabled = Boolean(disabled && disabledTooltipContent);

  function preload() {
    if (!disabled) void loadDropdownSelect();
  }

  function activate() {
    if (disabled) return;
    setIsActivated(true);
  }

  const staticButton = (
    <Button
      {...omitUndefined({
        id,
        'aria-label': ariaLabel,
        'aria-labelledby': ariaLabelledby,
        'aria-disabled': isSoftDisabled ? true : undefined,
      })}
      isDisabled={Boolean(disabled && !isSoftDisabled)}
      aria-haspopup="listbox"
      aria-expanded={false}
      onPress={activate}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          activate();
        }
      }}
      className={cn(
        'relative w-fit text-sm flex items-center rounded-lg gap-1.5 border-[1.25px] border-zinc-300 bg-zinc-50 px-2 py-0.5 text-left dark:border-zinc-600 dark:bg-zinc-700 aria-expanded:bg-zinc-100 dark:aria-expanded:bg-zinc-600 whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-(--accent-color)',
        buttonClassName,
        className,
        disabled && 'opacity-50',
        disabled && !isSoftDisabled && 'pointer-events-none',
        isSoftDisabled && 'cursor-not-allowed'
      )}
    >
      <span>{selectedItem?.label}</span>
      <span className="ml-auto" aria-hidden="true">
        <ChevronDown strokeWidth={2.8} />
      </span>
    </Button>
  );

  const staticTrigger = (
    <span className="inline-flex" onPointerEnter={preload} onFocus={preload}>
      {isSoftDisabled ? (
        <Tooltip content={disabledTooltipContent} delay={{ open: 450 }}>
          {staticButton}
        </Tooltip>
      ) : (
        staticButton
      )}
    </span>
  );

  if (!isActivated) {
    return staticTrigger;
  }

  return (
    <Suspense fallback={staticTrigger}>
      <LazyDropdownSelect
        {...(props as unknown as DropdownProps<string>)}
        defaultOpen
      />
    </Suspense>
  );
}
