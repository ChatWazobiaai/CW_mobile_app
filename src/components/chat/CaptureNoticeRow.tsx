import { ShieldAlert } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { MediumText, RegularText } from '@/components/ui';
import { colors, radius } from '@/theme';
import { formatClock } from '@/utils/time';

/** The app's red for danger. */
const DANGER_RED = '#E5383B';

/** A notice in the chat: someone tried to screenshot or record it (the app blocked the picture). */
export function CaptureNoticeRow({ kind, mine, name, timestamp }: { kind: 'screenshot' | 'recording'; mine: boolean; name: string; timestamp: number }) {
  const { t } = useTranslation();
  const text = mine
    ? t(kind === 'recording' ? 'chat.youTriedRecording' : 'chat.youTriedScreenshot')
    : t(kind === 'recording' ? 'chat.captureRecording' : 'chat.captureScreenshot', { name });
  return (
    <View style={styles.row} accessible accessibilityLabel={text}>
      <View style={styles.pill}>
        <ShieldAlert size={15} color={DANGER_RED} />
        <MediumText fontSize={13} color={colors.black} style={styles.text}>
          {text}
        </MediumText>
        <RegularText fontSize={12} color={colors.gray}>
          {formatClock(timestamp)}
        </RegularText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', marginVertical: 6, paddingHorizontal: 12 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '92%', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.pureWhite },
  text: { flexShrink: 1 },
});
