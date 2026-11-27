import type { IconProps } from '@/types';

export function TableRowNewBottom2({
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
          transform="translate(3.25 8.75) rotate(-90)"
          x="4"
          y="-2.5"
        />
        <line
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x1="6"
          x2="6"
          y1="11.25"
          y2="7.25"
        />
        <line
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x1="4"
          x2="8"
          y1="9.25"
          y2="9.25"
        />
      </g>
    </svg>
  );
}
