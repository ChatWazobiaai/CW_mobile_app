import { Phone, PhoneIncoming, PhoneMissed, PhoneOff, PhoneOutgoing, Video } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { BoldText, MediumText, RegularText } from '@/components/ui';
import { colors, radius } from '@/theme';
import type { CallLog } from '@/types/shared';
import { formatClock } from '@/utils/time';

/** "4m 34s", "45s", "1h 2m". */
export function formatCallDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h) return `${h}h ${m}m`;
  return m ? `${m}m ${s}s` : `${s}s`;
}

/** A call logged in the chat: missed, declined, or how long it lasted. Tapping it calls back. */
/** Title for a call log: "Missed voice call", "Video call"… `mine` means I placed the call. */
export function callLogTitle(log: CallLog, mine: boolean, t: (key: string) => string): string {
  const video = log.type === 'video';
  if (log.outcome === 'completed') return t(video ? 'callLog.video' : 'callLog.voice');
  if (log.outcome === 'declined') return t(video ? 'callLog.declinedVideo' : 'callLog.declinedVoice');
  return mine ? t(video ? 'callLog.noAnswerVideo' : 'callLog.noAnswerVoice') : t(video ? 'callLog.missedVideo' : 'callLog.missedVoice');
}

export function CallLogRow({ log, mine, timestamp, onCallBack }: { log: CallLog; mine: boolean; timestamp: number; onCallBack?: (type: CallLog['type']) => void }) {
  const { t } = useTranslation();
  const video = log.type === 'video';
  const missed = log.outcome === 'missed' && !mine;
  const title = callLogTitle(log, mine, t);
  const detail = log.outcome === 'completed' ? formatCallDuration(log.durationSeconds) : null;
  const Icon = video ? Video : missed ? PhoneMissed : log.outcome === 'declined' ? PhoneOff : log.outcome === 'completed' ? (mine ? PhoneOutgoing : PhoneIncoming) : Phone;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}${detail ? `, ${detail}` : ''}. ${t('callLog.callBack')}`}
      onPress={() => onCallBack?.(log.type)}
      style={({ pressed }) => [styles.pill, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon size={14} color={colors.black} />
      {missed ? (
        <BoldText fontSize={12} color={colors.black}>
          {title}
        </BoldText>
      ) : (
        <MediumText fontSize={12} color={colors.black}>
          {title}
        </MediumText>
      )}
      <RegularText fontSize={12} color={colors.gray}>
        {detail ? `${detail} · ${formatClock(timestamp)}` : formatClock(timestamp)}
      </RegularText>
    </Pressable>
  );
}

// Same centred pill as the Today / Yesterday labels.
const styles = StyleSheet.create({
  pill: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.pureWhite, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, marginVertical: 8, maxWidth: '90%' },
});
