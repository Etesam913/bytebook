import type { ReactNode } from 'react';
import { cn } from '@utils/string-formatting';

export function SettingsRow({
  title,
  description,
  status,
  children,
  isFirst = false,
}: {
  title: string;
  description: string;
  // Secondary line under the description, e.g. the state of a background task.
  status?: string;
  children: ReactNode;
  isFirst?: boolean;
}) {
  return (
    <div
      className={cn(
        'grid grid-cols-[1fr_2fr] gap-4 px-0.5 py-2.5',
        !isFirst && 'border-t border-zinc-200 dark:border-zinc-700'
      )}
    >
      <div className="flex flex-col gap-1 h-fit">
        <h3 className="text-base font-bold">{title}</h3>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {description}
        </p>
        {status && (
          <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            {status}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
