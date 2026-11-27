import { ArrowRotateAnticlockwise } from '@/icons/arrow-rotate-anticlockwise';
import { getDefaultButtonVariants } from '@/animations';
import { MotionIconButton } from '@components/buttons';
import { Tooltip } from '@components/tooltip';

export function ResetToDefaultButton({
  ariaLabel,
  isDefault,
  onReset,
}: {
  ariaLabel: string;
  isDefault: boolean;
  onReset: () => void;
}) {
  return (
    <Tooltip
      content={isDefault ? 'Already set to default' : 'Reset to default'}
    >
      {/* aria-disabled keeps it focusable so the tooltip can explain why */}
      <MotionIconButton
        {...getDefaultButtonVariants({ disabled: isDefault })}
        aria-label={ariaLabel}
        aria-disabled={isDefault}
        onPress={() => {
          if (!isDefault) onReset();
        }}
      >
        <ArrowRotateAnticlockwise width="0.75rem" height="0.75rem" />
      </MotionIconButton>
    </Tooltip>
  );
}
