import { Pause, Play } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { MediumText } from '@/components/ui';
import { seekPlayback, togglePlayback, usePlayback } from '@/services/audioPlayback';
import { colors } from '@/theme';
import { formatDuration } from '@/utils/time';
import { resample } from '@/utils/waveform';

import { Waveform } from './Waveform';

interface VoiceNotePlayerProps {
  playbackKey: string;
  url: string;
  durationMs: number;
  waveform: number[];
  mine: boolean;
  playLabel: string;
  pauseLabel: string;
}

const BARS = 30;

/** Play / pause, a tappable waveform that shows progress, and the time. */
export function VoiceNotePlayer({ playbackKey, url, durationMs, waveform, mine, playLabel, pauseLabel }: VoiceNotePlayerProps) {
  const playback = usePlayback(playbackKey);
  const [width, setWidth] = useState(0);
  const total = playback.durationMs || durationMs;
  const progress = total > 0 ? Math.min(1, playback.positionMs / total) : 0;
  const tint = mine ? colors.pureWhite : colors.black;
  const muted = mine ? '#FFFFFF66' : '#00000044';

  const seek = (event: GestureResponderEvent) => {
    if (width <= 0) return;
    if (playback.key !== playbackKey) void togglePlayback(playbackKey, url);
    else void seekPlayback(playbackKey, event.nativeEvent.locationX / width);
  };

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playback.playing ? pauseLabel : playLabel}
        hitSlop={8}
        onPress={() => void togglePlayback(playbackKey, url)}
        style={[styles.play, { backgroundColor: mine ? colors.pureWhite : colors.black }]}
      >
        {playback.playing ? (
          <Pause size={16} color={mine ? colors.black : colors.pureWhite} fill={mine ? colors.black : colors.pureWhite} />
        ) : (
          <Play size={16} color={mine ? colors.black : colors.pureWhite} fill={mine ? colors.black : colors.pureWhite} />
        )}
      </Pressable>
      <Pressable onPress={seek} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.wave}>
        <Waveform
          samples={resample(waveform, BARS)}
          progress={progress}
          color={muted}
          activeColor={mine ? colors.pureWhite : colors.accentOnLight}
        />
      </Pressable>
      <MediumText fontSize={12} color={tint} style={styles.time}>
        {formatDuration(playback.key === playbackKey && playback.positionMs > 0 ? playback.positionMs : total)}
      </MediumText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 210 },
  play: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  wave: { flex: 1, justifyContent: 'center', height: 36 },
  time: { minWidth: 34, textAlign: 'right' },
});
