import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue, type ViewStyle } from 'react-native';

/**
 * Placeholders that stand in for content while it loads. One shared loop drives every block,
 * on the native thread, so a screen full of them costs one animation and stays in step.
 */
const progress = new Animated.Value(0);
let users = 0;
let loop: Animated.CompositeAnimation | null = null;

function useSharedLoop() {
  useEffect(() => {
    users += 1;
    if (!loop) {
      progress.setValue(0);
      loop = Animated.loop(
        Animated.timing(progress, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      );
      loop.start();
    }
    return () => {
      users -= 1;
      if (users === 0 && loop) {
        loop.stop();
        loop = null;
      }
    };
  }, []);
}

export type ShimmerTone = 'dark' | 'light';

const TONES: Record<ShimmerTone, { base: string; glow: string }> = {
  dark: { base: '#FFFFFF14', glow: '#FFFFFF' },
  light: { base: '#0000000F', glow: '#FFFFFF' },
};

/** Soft light that sweeps across: three bands, brightest in the middle. */
const BANDS = [
  { offset: 0, width: 0.34, opacity: 0.06 },
  { offset: 0.08, width: 0.18, opacity: 0.09 },
  { offset: 0.13, width: 0.08, opacity: 0.12 },
];

export function Shimmer({
  width = '100%',
  height = 14,
  radius = 7,
  tone = 'dark',
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  tone?: ShimmerTone;
  style?: ViewStyle;
}) {
  useSharedLoop();
  const [measured, setMeasured] = useState(0);
  const colors = TONES[tone];
  // The sweep crosses each block in the same time, whatever its width.
  const span = Math.max(measured, 1);
  return (
    <View
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
      style={[{ width, height, borderRadius: radius, backgroundColor: colors.base, overflow: 'hidden' }, style]}
    >
      {measured > 0
        ? BANDS.map((band, index) => {
            const bandWidth = Math.max(24, span * band.width);
            return (
              <Animated.View
                key={index}
                style={[
                  styles.band,
                  {
                    width: bandWidth,
                    left: span * band.offset,
                    backgroundColor: colors.glow,
                    opacity: band.opacity * (tone === 'light' ? 6 : 1),
                    transform: [
                      { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-span * 0.6, span * 1.1] }) },
                      { skewX: '-18deg' },
                    ],
                  },
                ]}
              />
            );
          })
        : null}
    </View>
  );
}

/** A list row: round picture, name and a shorter second line. */
export function ShimmerRow({ tone = 'dark', avatar = 52 }: { tone?: ShimmerTone; avatar?: number }) {
  return (
    <View style={styles.row}>
      <Shimmer width={avatar} height={avatar} radius={avatar / 2} tone={tone} />
      <View style={styles.rowText}>
        <Shimmer width="58%" height={14} tone={tone} />
        <Shimmer width="82%" height={11} tone={tone} />
      </View>
      <Shimmer width={38} height={10} tone={tone} />
    </View>
  );
}

export function ShimmerList({ rows = 7, tone = 'dark', avatar }: { rows?: number; tone?: ShimmerTone; avatar?: number }) {
  return (
    <View accessibilityRole="progressbar" style={styles.list}>
      {Array.from({ length: rows }, (_, index) => (
        <ShimmerRow key={index} tone={tone} avatar={avatar} />
      ))}
    </View>
  );
}

/** Chat bubbles on alternating sides, in varied widths. */
const BUBBLES: { mine: boolean; width: `${number}%`; height: number }[] = [
  { mine: false, width: '52%', height: 44 },
  { mine: true, width: '40%', height: 44 },
  { mine: true, width: '64%', height: 64 },
  { mine: false, width: '70%', height: 64 },
  { mine: false, width: '36%', height: 44 },
  { mine: true, width: '56%', height: 44 },
];

export function ShimmerBubbles({ tone = 'dark' }: { tone?: ShimmerTone }) {
  return (
    <View accessibilityRole="progressbar" style={styles.bubbles}>
      {BUBBLES.map((bubble, index) => (
        <Shimmer
          key={index}
          width={bubble.width}
          height={bubble.height}
          radius={22}
          tone={tone}
          style={{ alignSelf: bubble.mine ? 'flex-end' : 'flex-start' }}
        />
      ))}
    </View>
  );
}

/** Square tiles for picture grids. */
export function ShimmerGrid({ count = 6, size, gap = 8, tone = 'dark' }: { count?: number; size: number; gap?: number; tone?: ShimmerTone }) {
  return (
    <View accessibilityRole="progressbar" style={[styles.grid, { gap }]}>
      {Array.from({ length: count }, (_, index) => (
        <Shimmer key={index} width={size} height={size} radius={16} tone={tone} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: -20, bottom: -20 },
  list: { gap: 18, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowText: { flex: 1, gap: 9 },
  bubbles: { gap: 12, paddingVertical: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
});
