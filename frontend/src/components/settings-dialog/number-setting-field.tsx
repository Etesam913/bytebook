import { AppNumberField } from '@components/input/number-field';
import { ResetToDefaultButton } from './reset-to-default-button';

// Number input plus reset button shared by the numeric settings rows.
export function NumberSettingField({
  ariaLabel,
  resetAriaLabel,
  value,
  defaultValue,
  minValue,
  maxValue,
  step,
  maximumFractionDigits,
  onCommit,
}: {
  ariaLabel: string;
  resetAriaLabel: string;
  value: number;
  defaultValue: number;
  minValue: number;
  maxValue: number;
  step: number;
  maximumFractionDigits: number;
  onCommit: (nextValue: number) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <AppNumberField
        aria-label={ariaLabel}
        value={value}
        minValue={minValue}
        maxValue={maxValue}
        step={step}
        formatOptions={{ maximumFractionDigits }}
        onChange={(nextValue) => {
          if (Number.isFinite(nextValue) && nextValue !== value) {
            onCommit(nextValue);
          }
        }}
        inputClassName="bg-zinc-150 dark:bg-zinc-700 border-zinc-300 dark:border-zinc-600 w-20 h-8 text-sm my-auto"
      />
      <ResetToDefaultButton
        ariaLabel={resetAriaLabel}
        isDefault={value === defaultValue}
        onReset={() => onCommit(defaultValue)}
      />
    </div>
  );
}
