import type { IconProps } from '@/types';

export function Note({
  width = '1.25rem',
  height = '1.25rem',
  className,
  strokeWidth = 1.5,
}: IconProps) {
  return (
    <svg
      aria-hidden="true"
      style={{ width, height }}
      className={className}
      viewBox="0 0 18 18"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g fill="currentColor" stroke="currentColor">
        <line
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x1="5.75"
          x2="9"
          y1="11.25"
          y2="11.25"
        />
        <line
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x1="5.75"
          x2="12.25"
          y1="8.25"
          y2="8.25"
        />
        <line
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x1="5.75"
          x2="12.25"
          y1="5.25"
          y2="5.25"
        />
        <rect
          height="14.5"
          width="12.5"
          fill="none"
          rx="2"
          ry="2"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x="2.75"
          y="1.75"
        />
      </g>
    </svg>
  );
}
