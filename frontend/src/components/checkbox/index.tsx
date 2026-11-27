import type { ReactNode } from 'react';
import { Checkbox, type CheckboxProps } from 'react-aria-components/Checkbox';
import { cn } from '@utils/string-formatting';

type CheckboxChildrenState = {
  isSelected: boolean;
  isIndeterminate: boolean;
  /** The rendered box, so function children can place it themselves. */
  box: ReactNode;
};

export function CheckboxIndicator({
  isSelected,
  isIndeterminate,
}: Pick<CheckboxChildrenState, 'isSelected' | 'isIndeterminate'>) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'w-4 h-4 shrink-0 rounded-sm border flex items-center justify-center transition group-data-focus-visible:ring-2 group-data-focus-visible:ring-offset-2 group-data-focus-visible:ring-(--accent-color) dark:group-data-focus-visible:ring-offset-zinc-900',
        isSelected || isIndeterminate
          ? 'bg-(--accent-color) border-(--accent-color)'
          : 'border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900'
      )}
    >
      {isIndeterminate ? (
        <svg
          viewBox="0 0 18 18"
          aria-hidden="true"
          className="w-3 h-3 fill-white stroke-none"
        >
          <rect x={1} y={7.5} width={16} height={3} />
        </svg>
      ) : isSelected ? (
        <svg
          viewBox="0 0 18 18"
          aria-hidden="true"
          className="w-3 h-3 fill-none stroke-white stroke-[3px]"
        >
          <polyline points="2 9 7 14 16 4" />
        </svg>
      ) : null}
    </span>
  );
}

/** Styled checkbox with support for selected, indeterminate, and disabled states. */
export function AppCheckbox({
  className,
  children,
  ...props
}: Omit<CheckboxProps, 'children'> & {
  children?: ReactNode | ((state: CheckboxChildrenState) => ReactNode);
}) {
  return (
    <Checkbox
      {...props}
      className={cn(
        'flex items-center gap-1.5 group text-sm',
        typeof className === 'string' ? className : undefined
      )}
    >
      {({ isSelected, isIndeterminate }) => {
        const box = (
          <CheckboxIndicator
            isSelected={isSelected}
            isIndeterminate={isIndeterminate}
          />
        );

        if (typeof children === 'function') {
          return children({ isSelected, isIndeterminate, box });
        }
        return (
          <>
            {box}
            {children}
          </>
        );
      }}
    </Checkbox>
  );
}
