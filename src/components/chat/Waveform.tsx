import { StyleSheet, View } from 'react-native';

interface WaveformProps {
  samples: number[];
  /** 0..1 portion drawn in the active colour. */
  progress?: number;
  height?: number;
  color: string;
  activeColor: string;
  barWidth?: number;
}

/** Bar waveform; bars left of `progress` take the active colour. */
export function Waveform({ samples, progress = 0, height = 30, color, activeColor, barWidth = 3 }: WaveformProps) {
  const cutoff = progress * samples.length;
  return (
    <View style={[styles.row, { height }]}>
      {samples.map((sample, index) => (
        <View
          key={index}
          style={{
            width: barWidth,
            height: Math.max(3, Math.round(sample * height)),
            borderRadius: barWidth / 2,
            backgroundColor: index < cutoff ? activeColor : color,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1, overflow: 'hidden' },
});
