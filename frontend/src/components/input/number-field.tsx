import { Input as RACInput } from 'react-aria-components/Input';
import { Label } from 'react-aria-components/Label';
import {
  NumberField,
  type NumberFieldProps,
} from 'react-aria-components/NumberField';
import { cn } from '@utils/string-formatting';
import { inputStyles, labelStyles } from './shared';

// Numeric input with clamping, stepping, and locale-aware parsing from React Aria.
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
