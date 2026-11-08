import { omitUndefined } from '@utils/optional';
import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { Button } from 'react-aria-components/Button';
import { FieldError } from 'react-aria-components/FieldError';
import { Input as RACInput } from 'react-aria-components/Input';
import { Label } from 'react-aria-components/Label';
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

type ExtraInputAttrs = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | 'value'
  | 'defaultValue'
  | 'onChange'
  | 'onKeyDown'
  | 'onKeyUp'
  | 'name'
  | 'type'
  | 'autoFocus'
  | 'autoComplete'
  | 'autoCorrect'
  | 'maxLength'
  | 'minLength'
  | 'pattern'
  | 'placeholder'
  | 'className'
  | 'id'
  | 'disabled'
  | 'readOnly'
  | 'required'
>;

type SharedExtras = {
  className?: string | undefined;
  maxLength?: number | undefined;
  label?: string;
  placeholder?: string;
  inputClassName?: string;
  errorMessage?: ReactNode;
  inputAttrs?: ExtraInputAttrs;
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
  placeholder,
  inputClassName,
  errorMessage,
  className,
  maxLength = 75,
  inputAttrs,
  autoCapitalize,
  spellCheck,
  ...props
}: Omit<TextFieldProps, 'spellCheck' | 'className' | 'maxLength'> &
  SharedExtras) {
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
      {errorMessage && (
        <FieldError className="text-red-500 text-xs pt-1">
          {errorMessage}
        </FieldError>
      )}
    </TextField>
  );
}

export function AppSearchField({
  ref,
  label,
  placeholder,
  inputClassName,
  errorMessage,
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
        className={cn(inputStyles, inputClassName)}
      />
      <div
        className={cn(
          'absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5',
          label && 'top-[calc(50%+0.625rem)]'
        )}
      >
        <Button
          slot="clear"
          aria-label="Clear"
          className="text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 group-empty:hidden outline-none focus-visible:ring-2 focus-visible:ring-(--accent-color) rounded"
        />
        {suffix}
      </div>
      {errorMessage && (
        <FieldError className="text-red-500 text-xs pt-1">
          {errorMessage}
        </FieldError>
      )}
    </SearchField>
  );
}

/** Numeric input with clamping, stepping, and locale-aware parsing from React Aria. */
export function AppNumberField({
  label,
  inputClassName,
  errorMessage,
  className,
  ...props
}: Omit<NumberFieldProps, 'className'> & {
  className?: string | undefined;
  label?: string;
  inputClassName?: string;
  errorMessage?: ReactNode;
}) {
  return (
    <NumberField {...props} className={cn('flex flex-col', className)}>
      {label && <Label className={labelStyles}>{label}</Label>}
      <RACInput className={cn(inputStyles, inputClassName)} />
      {errorMessage && (
        <FieldError className="text-red-500 text-xs pt-1">
          {errorMessage}
        </FieldError>
      )}
    </NumberField>
  );
}
