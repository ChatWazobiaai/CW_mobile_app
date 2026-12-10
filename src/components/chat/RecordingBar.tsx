import { Send, Trash2 } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { IconButton, MediumText } from '@/components/ui';
import { colors, radius } from '@/theme';
import { formatDuration } from '@/utils/time';

import { Waveform } from './Waveform';

interface RecordingBarProps {
  durationMs: number;
  live: number[];
  sending: boolean;
  label: string;
  cancelLabel: string;
  sendLabel: string;
  onCancel: () => void;
  onSend: () => void;
}

/** Replaces the composer while a voice note is being recorded. */
export function RecordingBar({ durationMs, live, sending, label, cancelLabel, sendLabel, onCancel, onSend }: RecordingBarProps) {
  return (
    <View style={styles.row}>
      <IconButton label={cancelLabel} onPress={onCancel} size={50} backgroundColor={colors.pureWhite} disabled={sending}>
        <Trash2 size={20} color={colors.black} />
      </IconButton>
      <View style={styles.body} accessibilityLabel={label}>
        <View style={styles.dot} />
        <MediumText fontSize={15} color={colors.black} style={styles.time}>
          {formatDuration(durationMs)}
        </MediumText>
        <Waveform samples={live} color={colors.accentOnLight} activeColor={colors.accentOnLight} height={28} />
      </View>
      <IconButton label={sendLabel} onPress={onSend} size={50} backgroundColor={colors.black} disabled={sending}>
        {sending ? <ActivityIndicator color={colors.white} /> : <Send size={20} color={colors.white} />}
      </IconButton>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.pureWhite,
    borderRadius: radius.xl,
    paddingHorizontal: 16,
    height: 50,
    overflow: 'hidden',
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.black },
  time: { minWidth: 40 },
});
