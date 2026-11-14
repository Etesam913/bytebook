import Svg, { Path, Rect } from 'react-native-svg';

// Ported from the desktop app's icons/folder.tsx.
export function Folder({
  size = 20,
  color = '#71717a',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Path
        d="M1.75,7.75V3.75c0-.552,.448-1,1-1h3.797c.288,0,.563,.125,.753,.342l2.325,2.658"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
      />
      <Rect
        x={1.75}
        y={5.75}
        width={14.5}
        height={9.5}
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
