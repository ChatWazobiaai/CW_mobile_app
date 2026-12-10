import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

/** Pip positions on a 3×3 grid for each face. */
const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

export const DieFace = memo(function DieFace({ value, size, color = '#FFFFFF', pip = '#1B1B1B' }: { value: number; size: number; color?: string; pip?: string }) {
  const dot = size * 0.17;
  const pad = size * 0.16;
  const step = (size - pad * 2 - dot) / 2;
  return (
    <View style={[styles.face, { width: size, height: size, borderRadius: size * 0.2, backgroundColor: color }]}>
      {(PIPS[value] ?? []).map(([x, y], i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: pad + x * step,
            top: pad + y * step,
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            backgroundColor: value === 1 ? '#D32F2F' : pip,
          }}
        />
      ))}
    </View>
  );
});

interface Dice3DProps {
  value: number | null;
  /** Changes on every roll to replay the tumble. */
  rollKey: number;
  size?: number;
  /** A used die is greyed out. */
  used?: boolean;
  /** Tumble length, so two dice land at slightly different moments. */
  duration?: number;
}

/**
 * A die that tumbles in 3D when rolled: it spins on two axes, bounces and shows changing faces
 * until it settles on the rolled value. Its darker underside gives it a body.
 */
export function Dice3D({ value, rollKey, size = 56, used = false, duration = 700 }: Dice3DProps) {
  const spin = useRef(new Animated.Value(1)).current;
  const [shown, setShown] = useState(value ?? 6);

  useEffect(() => {
    if (rollKey === 0 || value === null) return undefined;
    spin.setValue(0);
    Animated.timing(spin, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const flicker = setInterval(() => setShown(1 + Math.floor(Math.random() * 6)), 70);
    const settle = setTimeout(() => {
      clearInterval(flicker);
      setShown(value);
    }, duration * 0.8);
    return () => {
      clearInterval(flicker);
      clearTimeout(settle);
    };
  }, [rollKey, value, duration, spin]);

  const rotateX = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '720deg'] });
  const rotateY = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '540deg'] });
  const lift = spin.interpolate({ inputRange: [0, 0.3, 0.6, 0.8, 1], outputRange: [0, -size * 0.7, 0, -size * 0.15, 0] });

  return (
    <Animated.View
      style={{
        opacity: used ? 0.35 : 1,
        transform: [{ perspective: 600 }, { translateY: lift }, { rotateX }, { rotateY }],
      }}
    >
      <View style={[styles.body, { width: size, height: size, borderRadius: size * 0.2, top: size * 0.08 }]} />
      <DieFace value={shown} size={size} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  face: { borderWidth: 1, borderColor: '#00000022' },
  body: { position: 'absolute', left: 0, backgroundColor: '#B9B2A6' },
});
