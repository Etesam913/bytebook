import Svg, { Line, Rect } from 'react-native-svg';

// Ported from the desktop app's icons/page.tsx.
export function Note({
  size = 20,
  color = '#71717a',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      {[
        [11.25, 9],
        [8.25, 12.25],
        [5.25, 12.25],
      ].map(([y, x2]) => (
        <Line
          key={y}
          x1={5.75}
          x2={x2}
          y1={y}
          y2={y}
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
        />
      ))}
      <Rect
        x={2.75}
        y={1.75}
        width={12.5}
        height={14.5}
        rx={2}
        ry={2}
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
      />
    </Svg>
  );
}
