import { omitUndefined } from '@utils/optional';
import type { ReactNode } from 'react';
import { FieldError } from 'react-aria-components/FieldError';
import { Input as RACInput } from 'react-aria-components/Input';
import { Label } from 'react-aria-components/Label';
import { Text } from 'react-aria-components/Text';
import {
  TextField,
  type TextFieldProps,
} from 'react-aria-components/TextField';
import { cn } from '@utils/string-formatting';
import {
  inputStyles,
  labelStyles,
  type SharedExtras,
  spellCheckToString,
} from './shared';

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
