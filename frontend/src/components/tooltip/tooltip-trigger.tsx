import {
  useRef,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { Focusable } from 'react-aria-components/Focusable';
import {
  OverlayArrow,
  Tooltip as RACTooltip,
  TooltipTrigger,
} from 'react-aria-components/Tooltip';
import { UNSAFE_PortalProvider } from 'react-aria/PortalProvider';
import { cn } from '@utils/string-formatting';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

export type TooltipProps = {
  content: ReactNode;
  shortcut?: string | undefined;
  children: ReactElement;
  placement?: TooltipPlacement;
  delay?: { open?: number; close?: number };
  disabled?: boolean;
  // A natively disabled child can't open the tooltip; give it aria-disabled instead.
  className?: string | undefined;
  // Optional portal container. Pass an element ref to render the tooltip inside that element (e.g. inside an open dialog).
  root?: HTMLElement | RefObject<HTMLElement | null> | null | undefined;
};

export function TooltipInner({
  content,
  shortcut,
  children,
  placement = 'top',
  delay = { open: 250, close: 100 },
  disabled = false,
  className,
  root,
}: TooltipProps) {
  const triggerRef = useRef<HTMLElement>(null);

  const trigger = (
    <TooltipTrigger
      delay={delay.open ?? 250}
      closeDelay={delay.close ?? 100}
      isDisabled={disabled}
    >
      <Focusable ref={triggerRef} isDisabled={disabled}>
        {children as Parameters<typeof Focusable>[0]['children']}
      </Focusable>
      <TooltipContent placement={placement} className={className}>
        {content}
        {shortcut && (
          <>
            {' ('}
            <kbd className="[font-family:var(--code-block-font-family,monospace)]">
              {shortcut}
            </kbd>
            {')'}
          </>
        )}
      </TooltipContent>
    </TooltipTrigger>
  );

  if (root) {
    const getContainer = () => {
      if (root instanceof HTMLElement) return root;
      return root.current ?? document.body;
    };
    return (
      <UNSAFE_PortalProvider getContainer={getContainer}>
        {trigger}
      </UNSAFE_PortalProvider>
    );
  }

  return trigger;
}

// Share the presentation with overlays anchored to elements outside React.
export function TooltipContent({
  children,
  placement = 'top',
  className,
  ...props
}: Omit<ComponentProps<typeof RACTooltip>, 'children' | 'className'> & {
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <RACTooltip
      {...props}
      placement={placement}
      offset={8}
      className={(renderProps) => {
        const {
          isEntering,
          isExiting,
          placement: actualPlacement,
        } = renderProps;
        return cn(
          'group rounded-md px-2 py-1.5 text-sm shadow-md border bg-zinc-50 dark:bg-zinc-750 border-zinc-300 dark:border-zinc-600 whitespace-pre-wrap wrap-break-word max-w-xs z-1000 outline-none will-change-transform transition',
          isEntering && 'duration-150 ease-out',
          isExiting && 'duration-75 ease-in',
          (isEntering || isExiting) && 'opacity-0',
          isEntering && actualPlacement === 'top' && 'translate-y-1',
          isEntering && actualPlacement === 'bottom' && '-translate-y-1',
          isEntering && actualPlacement === 'left' && 'translate-x-1',
          isEntering && actualPlacement === 'right' && '-translate-x-1',
          className
        );
      }}
    >
      <OverlayArrow>
        <svg
          aria-hidden="true"
          width={10}
          height={10}
          viewBox="0 0 10 10"
          className="block fill-zinc-50 dark:fill-zinc-750 stroke-zinc-300 dark:stroke-zinc-600 group-data-[placement=bottom]:rotate-180 group-data-[placement=left]:-rotate-90 group-data-[placement=right]:rotate-90"
        >
          <path d="M0 0 L5 5 L10 0" />
        </svg>
      </OverlayArrow>
      {children}
    </RACTooltip>
  );
}

// Controlled tooltip anchored to an arbitrary DOM element (e.g. shadow DOM row).
export function AnchoredTooltip({
  anchor,
  placement,
  className,
  children,
}: {
  anchor: HTMLElement;
  placement: TooltipPlacement;
  className?: string;
  children: ReactNode;
}) {
  return (
    <TooltipTrigger isOpen>
      <TooltipContent
        triggerRef={{ current: anchor }}
        placement={placement}
        className={className}
      >
        {children}
      </TooltipContent>
    </TooltipTrigger>
  );
}
