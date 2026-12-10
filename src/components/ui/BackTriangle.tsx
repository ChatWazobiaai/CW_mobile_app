import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

/** Rounded left-pointing triangle used as the back control in the reference designs. */
export function BackTriangle({ size = 22, color = colors.white }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M6.2 13.7c-1.3-.8-1.3-2.6 0-3.4l9-5.5c1.3-.8 3 .1 3 1.7v11c0 1.6-1.7 2.5-3 1.7l-9-5.5z"
        fill={color}
      />
    </Svg>
  );
}
