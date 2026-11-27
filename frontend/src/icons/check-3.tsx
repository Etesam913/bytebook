import type { IconProps } from '@/types';
import { motion } from 'motion/react';

export function Check3({
  width = '1.25rem',
  height = '1.25rem',
  className,
  strokeWidth = 1.5,
  animateDrawing = false,
}: IconProps & { animateDrawing?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      style={{ width, height }}
      viewBox="0 0 18 18"
      xmlns="http://www.w3.org/2000/svg"
    >
      <motion.path
        d="M2.75,9c1.54,1.537,2.745,3.312,3.75,5.25,2.333-4.417,5.25-7.917,8.75-10.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        initial={animateDrawing && { pathLength: 0 }}
        animate={animateDrawing && { pathLength: 1 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
      />
    </svg>
  );
}
