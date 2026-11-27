import type { IconProps } from '@/types';

export function WindowCode({
  width = '1.125rem',
  height = '1.125rem',
  className,
  strokeWidth = 1.5,
}: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      style={{ width, height }}
      viewBox="0 0 18 18"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g fill="currentColor">
        <rect
          height="12.5"
          width="14.5"
          fill="none"
          rx="2"
          ry="2"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          transform="translate(18 18) rotate(180)"
          x="1.75"
          y="2.75"
        />
        <circle cx="4.25" cy="5.25" fill="currentColor" r=".75" stroke="none" />
        <circle cx="6.75" cy="5.25" fill="currentColor" r=".75" stroke="none" />
        <polyline
          fill="none"
          points="10.75 12.25 13 10 10.75 7.75"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        />
        <polyline
          fill="none"
          points="7.25 12.25 5 10 7.25 7.75"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        />
      </g>
    </svg>
  );
}
