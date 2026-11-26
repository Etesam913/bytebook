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
      showWhenDisabled={isDefault}
    >
      <MotionIconButton
        {...getDefaultButtonVariants()}
        aria-label={ariaLabel}
        isDisabled={isDefault}
        onPress={onReset}
      >
        <ArrowRotateAnticlockwise width="0.75rem" height="0.75rem" />
      </MotionIconButton>
    </Tooltip>
  );
}
