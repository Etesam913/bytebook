import type { IconProps } from '@/types';

export function TableColNewLeft2({
  width = '1.25rem',
  height = '1.25rem',
  className,
  strokeWidth = 1.75,
}: IconProps) {
  return (
    <svg
      aria-hidden="true"
      style={{ width, height }}
      viewBox="0 0 12 12"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <g fill="currentColor">
        <rect
          height="10.5"
          width="4"
          fill="none"
          rx="1.5"
          ry="1.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x="7.25"
          y=".75"
        />
        <line
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x1=".75"
          x2="4.75"
          y1="6"
          y2="6"
        />
        <line
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x1="2.75"
          x2="2.75"
          y1="4"
          y2="8"
        />
      </g>
    </svg>
  );
}
