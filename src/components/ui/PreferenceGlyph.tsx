import Svg, { Circle } from 'react-native-svg';

import { colors } from '@/theme';

/** Header glyph that opens chat preferences: a ring with two small side "ears". */
export function PreferenceGlyph({ size = 24, color = colors.black }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={6.2} stroke={color} strokeWidth={2} fill="none" />
      <Circle cx={2.6} cy={12} r={1.8} fill={color} />
      <Circle cx={21.4} cy={12} r={1.8} fill={color} />
    </Svg>
  );
}
