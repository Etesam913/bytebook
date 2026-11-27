import type { IconProps } from '@/types';

export function TableRowsMinus2({
  width = '1.25rem',
  height = '1.25rem',
  className,
  strokeWidth = 1.75,
}: IconProps) {
  return (
    <svg
      aria-hidden="true"
      style={{ width, height }}
      viewBox="0 0 18 18"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <g fill="currentColor">
        <path
          d="M2.25 6.75H15.75"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        />
        <path
          d="M2.25 11.25H15.75"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        />
        <path
          d="M15.75 11.25V4.75C15.75 3.65 14.8546 2.75 13.75 2.75H4.25C3.1454 2.75 2.25 3.65 2.25 4.75V13.25C2.25 14.35 3.1454 15.25 4.25 15.25H9.42099"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        />
        <path
          d="M17.25 14.25H12.25"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        />
      </g>
    </svg>
  );
}
