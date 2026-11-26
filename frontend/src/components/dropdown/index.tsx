import { omitUndefined } from '@utils/optional';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Button } from 'react-aria-components/Button';
import { ListBox, ListBoxItem } from 'react-aria-components/ListBox';
import { Select, SelectValue } from 'react-aria-components/Select';
import type { Key } from 'react-aria-components';
import { ChevronDown } from '@/icons/chevron-down';
import type { DropdownItem } from '@/types';
import { cn } from '@utils/string-formatting';
import { AppMenuPopover } from '@components/menu';
import { Tooltip } from '@components/tooltip';

export function Dropdown<const Value extends string>({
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
}: {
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
}) {
  const selectedKey =
    items.find((item) => item.value === value)?.value ??
    items[0]?.value ??
    null;

  function handleSelectionChange(key: Key | null) {
    const item = items.find((i) => i.value === key);
    if (item) onChange?.(item);
  }

  const dropdown = (
    <Select
      {...omitUndefined({
        id,
        'aria-label': ariaLabel,
        'aria-labelledby': ariaLabelledby,
      })}
      isDisabled={disabled ?? false}
      selectedKey={selectedKey}
      onSelectionChange={handleSelectionChange}
    >
      <Button
        className={cn(
          'relative w-fit text-sm flex items-center rounded-lg gap-1.5 border-[1.25px] border-zinc-300 bg-zinc-50 px-2 py-0.5 text-left dark:border-zinc-600 dark:bg-zinc-700 aria-expanded:bg-zinc-100 dark:aria-expanded:bg-zinc-600 whitespace-nowrap outline-hidden',
          buttonClassName,
          className,
          disabled && 'pointer-events-none opacity-50'
        )}
      >
        {({ isPressed }) => (
          <>
            <SelectValue />
            <motion.span
              className="ml-auto"
              animate={{ rotateZ: isPressed ? 180 : 0 }}
              aria-hidden="true"
            >
              <ChevronDown strokeWidth={2.8} />
            </motion.span>
          </>
        )}
      </Button>
      <AppMenuPopover className="w-(--trigger-width)">
        <ListBox className="flex flex-col overflow-y-auto overflow-x-hidden px-[0.28125rem] py-1.5 gap-0.5 outline-hidden text-sm">
          {items.map((item) => (
            <ListBoxItem
              key={item.value}
              id={item.value}
              textValue={item.value}
              className={({ isFocused, isSelected }) =>
                cn(
                  'outline-hidden focus-visible:ring-0 rounded-lg w-full px-2.5 py-0.5 text-left whitespace-nowrap text-nowrap text-ellipsis overflow-hidden flex cursor-default',
                  isFocused && 'bg-(--accent-color) text-white',
                  !isFocused && isSelected && 'bg-zinc-150 dark:bg-zinc-600'
                )
              }
            >
              {item.label}
            </ListBoxItem>
          ))}
        </ListBox>
      </AppMenuPopover>
    </Select>
  );

  if (!disabled || !disabledTooltipContent) {
    return dropdown;
  }

  return (
    <Tooltip content={disabledTooltipContent} delay={{ open: 450 }}>
      <span
        className="inline-flex"
        tabIndex={0}
        role="button"
        aria-disabled
        aria-label={ariaLabel}
      >
        {dropdown}
      </span>
    </Tooltip>
  );
}
