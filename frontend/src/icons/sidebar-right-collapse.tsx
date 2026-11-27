import type { IconProps } from '@/types';

export function SidebarRightCollapse({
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
        <line
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          x1="11.75"
          x2="11.75"
          y1="2.75"
          y2="15.25"
        />
        <polyline
          fill="none"
          points="7.75 6.5 5.25 9 7.75 11.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        />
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
          x="1.75"
          y="2.75"
        />
      </g>
    </svg>
  );
}
