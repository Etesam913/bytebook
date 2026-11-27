import type { IconProps } from '@/types';

export function Magnifier({
  width = '1.25rem',
  height = '1.25rem',
  className,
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
        <line
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
          x1="7.652"
          x2="10.75"
          y1="7.652"
          y2="10.75"
        />
        <circle
          cx="5"
          cy="5"
          fill="none"
          r="3.75"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
        />
      </g>
    </svg>
  );
}
