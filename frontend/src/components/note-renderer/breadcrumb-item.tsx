import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { cn } from '@utils/string-formatting';

// Breadcrumb trail; pass isCurrent on the final BreadcrumbItem to mark aria-current="page".
export function BreadcrumbTrail({
  className,
  children,
  'aria-label': ariaLabel,
}: {
  className?: string;
  children: ReactNode;
  'aria-label': string;
}) {
  return (
    <nav aria-label={ariaLabel} className={cn('min-w-0', className)}>
      <ol className="flex min-w-0 items-center gap-1">{children}</ol>
    </nav>
  );
}

export function BreadcrumbItem({
  path,
  icon,
  children,
  className,
  isCurrent = false,
}: {
  path: string;
  icon?: ReactNode;
  children: string;
  className?: string;
  isCurrent?: boolean;
}) {
  return (
    <li
      className={cn(
        'flex items-center gap-1',
        isCurrent
          ? 'min-w-16 max-w-64'
          : "shrink-0 after:shrink-0 after:content-['/']"
      )}
    >
      <Link
        href={path}
        aria-current={isCurrent ? 'page' : undefined}
        className={cn(
          'flex min-w-0 cursor-default items-center gap-1 text-zinc-500 dark:text-zinc-300 hover:underline outline-none focus-visible:ring-2 focus-visible:ring-(--accent-color) rounded-sm',
          className
        )}
      >
        {icon && <span className="shrink-0">{icon}</span>}
        <span title={children} className="min-w-0 truncate">
          {children}
        </span>
      </Link>
    </li>
  );
}
