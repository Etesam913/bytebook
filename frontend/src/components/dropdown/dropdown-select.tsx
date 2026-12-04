import { omitUndefined } from '@utils/optional';
import type { ReactNode } from 'react';
import { Button } from 'react-aria-components/Button';
import { ListBox, ListBoxItem } from 'react-aria-components/ListBox';
import { Select, SelectValue } from 'react-aria-components/Select';
import type { Key } from 'react-aria-components';
import { ChevronDown } from '@/icons/chevron-down';
import type { DropdownItem } from '@/types';
import { cn } from '@utils/string-formatting';
import {
  AppMenuPopover,
  getMenuItemClasses,
  MENU_LIST_CLASSES,
} from '@components/menu';
import { Tooltip } from '@components/tooltip';

export type DropdownProps<Value extends string> = {
  items: readonly DropdownItem<Value>[];
  className?: string;
  buttonClassName?: string;
  // Falls back to the first item when the value is not one of the items.
  value: string | undefined;
  onChange?: (v: DropdownItem<Value>) => void;
  disabled?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  disabledTooltipContent?: ReactNode;
  id?: string;
};

export function DropdownSelect<const Value extends string>({
  items,
  className,
  buttonClassName,
  value,
  onChange,
  disabled,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  disabledTooltipContent,
  id,
  defaultOpen = false,
}: DropdownProps<Value> & { defaultOpen?: boolean }) {
  const selectedKey =
    items.find((item) => item.value === value)?.value ??
    items[0]?.value ??
    null;

  // With a tooltip, stay focusable via aria-disabled so it can explain why.
  const isSoftDisabled = Boolean(disabled && disabledTooltipContent);

  function handleSelectionChange(key: Key | null) {
    if (isSoftDisabled) return;
    const item = items.find((i) => i.value === key);
    if (item) onChange?.(item);
  }

  const trigger = (
    <Button
      aria-disabled={isSoftDisabled}
      className={cn(
        'relative w-fit text-sm flex items-center rounded-lg gap-1.5 border-[1.25px] border-zinc-300 bg-zinc-50 px-2 py-0.5 text-left dark:border-zinc-600 dark:bg-zinc-700 aria-expanded:bg-zinc-100 dark:aria-expanded:bg-zinc-600 whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-(--accent-color)',
        buttonClassName,
        className,
        disabled && 'opacity-50',
        disabled && !isSoftDisabled && 'pointer-events-none',
        isSoftDisabled && 'cursor-not-allowed'
      )}
    >
      {({ isPressed }) => (
        <>
          <SelectValue />
          <span
            className={cn(
              'ml-auto transition-transform duration-150 motion-reduce:transition-none',
              isPressed && 'rotate-180'
            )}
            aria-hidden="true"
          >
            <ChevronDown strokeWidth={2.8} />
          </span>
        </>
      )}
    </Button>
  );

  return (
    <Select
      {...omitUndefined({
        id,
        'aria-label': ariaLabel,
        'aria-labelledby': ariaLabelledby,
      })}
      defaultOpen={defaultOpen && !disabled}
      isDisabled={(disabled ?? false) && !isSoftDisabled}
      {...(isSoftDisabled && { isOpen: false })}
      selectedKey={selectedKey}
      onSelectionChange={handleSelectionChange}
    >
      {isSoftDisabled ? (
        <Tooltip content={disabledTooltipContent} delay={{ open: 450 }}>
          {trigger}
        </Tooltip>
      ) : (
        trigger
      )}
      <AppMenuPopover className="w-(--trigger-width)">
        <ListBox className={MENU_LIST_CLASSES}>
          {items.map((item) => (
            <ListBoxItem
              key={item.value}
              id={item.value}
              textValue={item.textValue}
              className={(state) => cn(getMenuItemClasses(state), 'px-2.5')}
            >
              {item.label}
            </ListBoxItem>
          ))}
        </ListBox>
      </AppMenuPopover>
    </Select>
  );
}
