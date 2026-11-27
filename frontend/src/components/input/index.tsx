import { Xmark } from '@/icons/xmark';
import { omitUndefined } from '@utils/optional';
import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { Button } from 'react-aria-components/Button';
import { FieldError } from 'react-aria-components/FieldError';
import { Input as RACInput } from 'react-aria-components/Input';
import { Label } from 'react-aria-components/Label';
import { Text } from 'react-aria-components/Text';
import {
  NumberField,
  type NumberFieldProps,
} from 'react-aria-components/NumberField';
import {
  SearchField,
  type SearchFieldProps,
} from 'react-aria-components/SearchField';
import {
  TextField,
  type TextFieldProps,
} from 'react-aria-components/TextField';
import { cn } from '@utils/string-formatting';

const labelStyles =
  'text-sm cursor-pointer pb-2 text-zinc-500 dark:text-zinc-300';

const inputStyles =
  'bg-zinc-50 dark:bg-zinc-700 py-1 px-2 rounded-md border-2 border-zinc-150 dark:border-zinc-600 w-full outline-none focus:border-(--accent-color)';

type SharedExtras = {
  className?: string | undefined;
  maxLength?: number | undefined;
  label?: string;
  placeholder?: string;
  inputClassName?: string;
  inputAttrs?: Pick<
    InputHTMLAttributes<HTMLInputElement>,
    'onClick' | 'onFocus'
  >;
  /** Routed to the underlying input element. */
  autoCapitalize?: string;
  /** Accepts boolean or string; coerced to react-aria's string form. */
  spellCheck?: boolean | 'true' | 'false';
  ref?: Ref<HTMLInputElement>;
};

function spellCheckToString(
  value: boolean | 'true' | 'false' | undefined
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return value;
}

export function AppTextField({
  ref,
  label,
  description,
  errorMessage,
  placeholder,
  inputClassName,
  className,
  maxLength = 75,
  inputAttrs,
  autoCapitalize,
  spellCheck,
  ...props
}: Omit<TextFieldProps, 'spellCheck' | 'className' | 'maxLength'> &
  SharedExtras & {
    description?: ReactNode;
    // Shown (and linked via aria-describedby) only while the field is invalid.
    errorMessage?: ReactNode | undefined;
  }) {
  return (
    <TextField
      {...omitUndefined({
        ...props,
        spellCheck: spellCheckToString(spellCheck),
      })}
      {...omitUndefined({ maxLength })}
      className={cn('flex flex-col', className)}
    >
      {label && <Label className={labelStyles}>{label}</Label>}
      <RACInput
        ref={ref ?? null}
        {...omitUndefined({ ...inputAttrs, autoCapitalize, placeholder })}
        className={cn(inputStyles, inputClassName)}
      />
      {description && (
        <Text
          slot="description"
          className="pt-1 text-xs text-zinc-500 dark:text-zinc-400"
        >
          {description}
        </Text>
      )}
      {/* Without children, FieldError shows native validation messages (e.g. isRequired) */}
      <FieldError
        elementType="div"
        className="wrap-anywhere pt-1 text-xs text-red-600 dark:text-red-400 empty:hidden"
      >
        {errorMessage}
      </FieldError>
    </TextField>
  );
}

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

/** Numeric input with clamping, stepping, and locale-aware parsing from React Aria. */
export function AppNumberField({
  label,
  inputClassName,
  className,
  ...props
}: Omit<NumberFieldProps, 'className'> & {
  className?: string | undefined;
  label?: string;
  inputClassName?: string;
}) {
  return (
    <NumberField {...props} className={cn('flex flex-col', className)}>
      {label && <Label className={labelStyles}>{label}</Label>}
      <RACInput className={cn(inputStyles, inputClassName)} />
    </NumberField>
  );
}
