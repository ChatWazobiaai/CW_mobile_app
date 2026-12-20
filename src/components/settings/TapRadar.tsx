import { useIsFocused } from 'expo-router';
import { Radar } from 'lucide-react-native';
import { Animated, StyleSheet, View } from 'react-native';

import { useLoop, useReduceMotion } from '@/components/home/motion';
import { colors } from '@/theme';

const GREEN = '#25C26E';
const SIZE = 112;
const WAVE_MS = 2400;

/** One ring that grows out of the centre and fades, like a radar ping. */
function Wave({ delay, run }: { delay: number; run: boolean }) {
  const progress = useLoop(WAVE_MS, { run, delay });
  return (
    <Animated.View
      style={[
        styles.wave,
        {
          opacity: progress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.6, 0] }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
        },
      ]}
    />
  );
}

/**
 * TapConnect's radar on the Settings card: rings ping out from the green centre and a beam
 * sweeps round. Still (plain rings) when the phone asks for less motion or the tab isn't showing.
 */
export function TapRadar() {
  const reduce = useReduceMotion();
  const focused = useIsFocused();
  const run = focused && !reduce;
  const sweep = useLoop(3600, { run });
  const breathe = useLoop(1800, { run, bounce: true });

  return (
    <View style={styles.box} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={[styles.ring, styles.ring3]} />
      <View style={[styles.ring, styles.ring2]} />
      <View style={[styles.ring, styles.ring1]} />
      {run ? (
        <>
          <Wave delay={0} run={run} />
          <Wave delay={WAVE_MS / 3} run={run} />
          <Wave delay={(WAVE_MS * 2) / 3} run={run} />
          {/* The beam: a thin line from the centre out, turning once every few seconds. */}
          <Animated.View style={[styles.beamArm, { transform: [{ rotate: sweep.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}>
            <View style={styles.beam} />
          </Animated.View>
        </>
      ) : null}
      <Animated.View style={[styles.core, { transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]}>
        <Radar size={22} color={colors.black} />
      </Animated.View>
    </View>
  );
}

/** The small "Find people near you" dot, blinking softly. */
export function TapDot() {
  const reduce = useReduceMotion();
  const focused = useIsFocused();
  const blink = useLoop(1400, { run: focused && !reduce, bounce: true });
  return <Animated.View style={[styles.dot, { opacity: blink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) }]} />;
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 1, borderColor: GREEN },
  ring1: { width: 64, height: 64, borderRadius: 32, opacity: 0.45 },
  ring2: { width: 88, height: 88, borderRadius: 44, opacity: 0.25 },
  ring3: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, opacity: 0.12 },
  wave: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 1.5, borderColor: GREEN },
  beamArm: { position: 'absolute', width: SIZE, height: SIZE, alignItems: 'center' },
  beam: { width: 2, height: SIZE / 2, borderRadius: 1, backgroundColor: GREEN, opacity: 0.5 },
  core: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: GREEN },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: GREEN },
});
