import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/components/home/motion';
import { colors } from '@/theme';

/**
 * Sabi's face inside soft, slowly turning rings: the "AI is here" mark.
 * While Sabi thinks the rings turn faster and the halo breathes.
 */
export function SabiOrb({ source, size, thinking = false }: { source: ImageSourcePropType; size: number; thinking?: boolean }) {
  const reduce = useReduceMotion();
  const spin = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduce) return;
    spin.setValue(0);
    const turning = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: thinking ? 1600 : 9000, easing: Easing.linear, useNativeDriver: true }),
    );
    const breathing = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: thinking ? 600 : 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: thinking ? 600 : 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    turning.start();
    breathing.start();
    return () => {
      turning.stop();
      breathing.stop();
    };
  }, [breathe, reduce, spin, thinking]);

  const ring = size * 1.32;
  const halo = size * 1.7;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const back = spin.interpolate({ inputRange: [0, 1], outputRange: ['360deg', '0deg'] });
  const haloScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.05] });
  const haloOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.35, thinking ? 0.9 : 0.6] });

  return (
    <View style={{ width: halo, height: halo, alignItems: 'center', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants">
      <Animated.View
        style={[
          styles.halo,
          { width: halo, height: halo, borderRadius: halo / 2, opacity: haloOpacity, transform: [{ scale: haloScale }] },
        ]}
      />
      {/* Two broken rings turning opposite ways. */}
      <Animated.View style={[styles.ring, { width: ring, height: ring, borderRadius: ring / 2, transform: [{ rotate }] }]} />
      <Animated.View
        style={[
          styles.ring,
          styles.ringInner,
          { width: ring - size * 0.16, height: ring - size * 0.16, borderRadius: ring, transform: [{ rotate: back }] },
        ]}
      />
      <Image source={source} style={{ width: size, height: size, borderRadius: size / 2 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  halo: { position: 'absolute', backgroundColor: '#FFFFFF0D', borderWidth: 1, borderColor: '#FFFFFF14' },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: '#FFFFFF33',
    borderTopColor: colors.pureWhite,
    borderRightColor: 'transparent',
  },
  ringInner: { borderColor: '#FFFFFF1F', borderBottomColor: '#FFFFFFAA', borderLeftColor: 'transparent' },
});
