import type { CSSProperties, ReactNode } from 'react';
import { Button, type ButtonProps } from 'react-aria-components/Button';
import { cn } from '@utils/string-formatting';

type ScaleTarget = {
  scale?: number;
};

type ScaleMotionProps = {
  whileHover?: ScaleTarget;
  whileTap?: ScaleTarget;
  whileFocus?: ScaleTarget;
};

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

function buildScaleStyle({
  style,
  whileHover,
  whileTap,
  whileFocus,
}: {
  style?: CSSProperties | undefined;
  whileHover?: ScaleTarget | undefined;
  whileTap?: ScaleTarget | undefined;
  whileFocus?: ScaleTarget | undefined;
}): CSSProperties | undefined {
  const vars: Record<string, string> = {};
  if (whileHover?.scale !== undefined) {
    vars['--btn-hover-scale'] = String(whileHover.scale);
  }
  if (whileTap?.scale !== undefined) {
    vars['--btn-tap-scale'] = String(whileTap.scale);
  }
  if (whileFocus?.scale !== undefined) {
    vars['--btn-focus-scale'] = String(whileFocus.scale);
  }
  if (Object.keys(vars).length === 0) return style;
  return { ...(vars as CSSProperties), ...style };
}

function ScaleButtonBase({
  baseClassName,
  className,
  style,
  whileHover,
  whileTap,
  whileFocus,
  ...buttonProps
}: AppButtonProps & ScaleMotionProps & { baseClassName: string }) {
  const hasScale =
    whileHover?.scale !== undefined ||
    whileTap?.scale !== undefined ||
    whileFocus?.scale !== undefined;
  const mergedStyle = buildScaleStyle({
    style,
    whileHover,
    whileTap,
    whileFocus,
  });

  return (
    <Button
      {...buttonProps}
      {...(mergedStyle !== undefined ? { style: mergedStyle } : {})}
      className={cn(baseClassName, hasScale && 'bb-scale-btn', className)}
    />
  );
}

// Animated styled button supporting hover, tap, and focus scale via CSS transitions.
export function MotionButton(props: AppButtonProps & ScaleMotionProps) {
  return (
    <ScaleButtonBase
      {...props}
      baseClassName="bg-zinc-50 dark:bg-zinc-700 rounded-md text-left p-[6px] border-[1.25px] border-zinc-300 dark:border-zinc-600 flex gap-x-1.5 items-center disabled:bg-opacity-75 select-none will-change-transform"
    />
  );
}

// Animated icon button supporting hover, tap, and focus scale via CSS transitions.
export function MotionIconButton(props: AppButtonProps & ScaleMotionProps) {
  return <ScaleButtonBase {...props} baseClassName={ICON_BUTTON_CLASSES} />;
}
