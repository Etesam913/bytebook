import type { IconProps } from '@/types';

const SPOKE_COUNT = 12;

export function Loader({
  width = '1.25rem',
  height = '1.25rem',
  className,
}: IconProps) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      style={{ width, height }}
      className={className}
    >
      <g
        strokeWidth="8.5"
        strokeLinecap="round"
        className="origin-center stroke-zinc-500 dark:stroke-zinc-400 motion-safe:animate-loader"
      >
        {Array.from({ length: SPOKE_COUNT }, (_, i) => (
          <line
            key={i}
            x1="50"
            y1="9"
            x2="50"
            y2="27"
            opacity={1 - (i / SPOKE_COUNT) * 0.75}
            transform={`rotate(${-i * (360 / SPOKE_COUNT)} 50 50)`}
          />
        ))}
      </g>
    </svg>
  );
}
