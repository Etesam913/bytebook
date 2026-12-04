import { Xmark } from '@/icons/xmark';
import { omitUndefined } from '@utils/optional';
import type { ReactNode } from 'react';
import { Button } from 'react-aria-components/Button';
import { Input as RACInput } from 'react-aria-components/Input';
import { Label } from 'react-aria-components/Label';
import {
  SearchField,
  type SearchFieldProps,
} from 'react-aria-components/SearchField';
import { cn } from '@utils/string-formatting';
import {
  inputStyles,
  labelStyles,
  type SharedExtras,
  spellCheckToString,
} from './shared';

export function AppSearchField({
  ref,
  label,
  placeholder,
  inputClassName,
  className,
  maxLength = 75,
  inputAttrs,
  autoCapitalize,
  spellCheck,
  suffix,
  ...props
}: Omit<SearchFieldProps, 'spellCheck' | 'className' | 'maxLength'> &
  SharedExtras & { suffix?: ReactNode }) {
  return (
    <SearchField
      {...omitUndefined({
        ...props,
        spellCheck: spellCheckToString(spellCheck),
      })}
      {...omitUndefined({ maxLength })}
      className={cn('flex flex-col relative group', className)}
    >
      {label && <Label className={labelStyles}>{label}</Label>}
      <RACInput
        ref={ref ?? null}
        {...omitUndefined({ ...inputAttrs, autoCapitalize, placeholder })}
        className={cn(
          inputStyles,
          'group-not-data-empty:pr-7 [&::-webkit-search-cancel-button]:hidden',
          suffix && 'pr-8 group-not-data-empty:pr-12',
          inputClassName
        )}
      />
      <div
        className={cn(
          'absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5',
          label && 'top-[calc(50%+0.625rem)]'
        )}
      >
        <Button
          slot="clear"
          className="grid size-5 place-items-center rounded text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 group-data-empty:hidden outline-none focus-visible:ring-2 focus-visible:ring-(--accent-color)"
        >
          <span aria-hidden="true" className="inline-flex">
            <Xmark width="0.875rem" height="0.875rem" />
          </span>
        </Button>
        {suffix}
      </div>
    </SearchField>
  );
}
