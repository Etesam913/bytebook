import { omitUndefined } from '@utils/optional';
import type { CSSProperties, ReactNode } from 'react';

export function FloatingTextFormatMenu({
  isOpen,
  floatingStyles,
  setFloating,
  children,
}: {
  isOpen: boolean;
  floatingStyles: CSSProperties;
  setFloating: (node: HTMLElement | null) => void;
  children: ReactNode;
}) {
  if (!isOpen) return null;

  return (
    <div
      ref={setFloating}
      data-testid="floating-toolbar"
      style={{
        ...omitUndefined(floatingStyles),
        animation: 'bb-fade-in 0.15s cubic-bezier(0, 0.55, 0.45, 1) both',
      }}
      className="bg-zinc-50/92.5 dark:bg-zinc-700/92.5 p-1 rounded-md shadow-lg flex items-center gap-2 z-10 border border-zinc-300 dark:border-zinc-600"
    >
      {children}
    </div>
  );
}
