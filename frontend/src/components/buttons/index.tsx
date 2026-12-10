import type { CSSProperties, ReactNode } from 'react';
import { Button, type ButtonProps } from 'react-aria-components/Button';
import { cn } from '@utils/string-formatting';

type AppButtonProps = Omit<ButtonProps, 'className' | 'children' | 'style'> & {
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
};

const ICON_BUTTON_CLASSES =
  'bg-transparent border-0 focus-visible:bg-zinc-100 dark:focus-visible:bg-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 rounded-md h-auto p-1.5 disabled:opacity-30 aria-disabled:opacity-30 aria-disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-(--accent-color) outline-none will-change-transform';

// Transparent icon-only button with hover/focus background.
export function AppIconButton({ className, style, ...props }: AppButtonProps) {
  return (
    <Button
      {...props}
      {...(style !== undefined ? { style } : {})}
      className={cn(ICON_BUTTON_CLASSES, className)}
    />
  );
}

type MotionButtonProps = AppButtonProps & {
  scale?: boolean | { hover: number; press: number };
};

function ScaleButtonBase({
  baseClassName,
  className,
  scale = true,
  style,
  ...props
}: MotionButtonProps & { baseClassName: string }) {
  const scaleStyle: CSSProperties & {
    '--btn-hover-scale'?: number;
    '--btn-tap-scale'?: number;
  } =
    typeof scale === 'object'
      ? {
          '--btn-hover-scale': scale.hover,
          '--btn-tap-scale': scale.press,
          ...style,
        }
      : (style ?? {});

  return (
    <Button
      {...props}
      style={scaleStyle}
      className={cn(baseClassName, scale && 'bb-scale-btn', className)}
    />
  );
}

// Animated styled button supporting hover, tap, and focus scale via CSS transitions.
export function MotionButton(props: MotionButtonProps) {
  return (
    <ScaleButtonBase
      {...props}
      baseClassName="bg-zinc-50 dark:bg-zinc-700 rounded-md text-left p-[6px] border-[1.25px] border-zinc-300 dark:border-zinc-600 flex gap-x-1.5 items-center disabled:bg-opacity-75 select-none will-change-transform"
    />
  );
}

// Animated icon button supporting hover, tap, and focus scale via CSS transitions.
export function MotionIconButton(props: MotionButtonProps) {
  return <ScaleButtonBase {...props} baseClassName={ICON_BUTTON_CLASSES} />;
}
