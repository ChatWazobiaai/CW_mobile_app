import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius } from '@/theme';

interface ProgressBarProps {
  /** 0 to 1. Leave out for work whose length is unknown: a segment then glides across the track. */
  progress?: number | null;
  height?: number;
  color?: string;
  trackColor?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * A slim progress bar animated on the native thread (transforms only), so it stays smooth while
 * JavaScript is busy loading or uploading.
 */
export function ProgressBar({
  progress = null,
  height = 4,
  color = colors.white,
  trackColor = 'rgba(255,255,255,0.14)',
  style,
  accessibilityLabel,
}: ProgressBarProps) {
  const [width, setWidth] = useState(0);
  const determinate = typeof progress === 'number';
  const clamped = determinate ? Math.max(0, Math.min(1, progress)) : 0;
  const fill = useRef(new Animated.Value(clamped)).current;
  const sweep = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!determinate) return undefined;
    const animation = Animated.timing(fill, {
      toValue: clamped,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [clamped, determinate, fill]);

  useEffect(() => {
    if (determinate) return undefined;
    sweep.setValue(0);
    const loop = Animated.loop(
      Animated.timing(sweep, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [determinate, sweep]);

  // The bar is full width and slid left: translateX keeps the left edge fixed without scaling corners.
  const barStyle = determinate
    ? { width, transform: [{ translateX: fill.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) }] }
    : {
        width: width * 0.36,
        transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-width * 0.36, width] }) }],
      };

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={determinate ? { min: 0, max: 100, now: Math.round(clamped * 100) } : undefined}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.track, { height, borderRadius: radius.pill, backgroundColor: trackColor }, style]}
    >
      {width > 0 ? (
        <Animated.View style={[styles.bar, { height, borderRadius: radius.pill, backgroundColor: color }, barStyle]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
  bar: { position: 'absolute', left: 0, top: 0 },
});
