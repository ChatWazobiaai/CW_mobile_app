import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { MediumText, RegularText } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
import { colors } from '@/theme';
import type { OfficialSummary } from '@/types/shared';
import { formatListTime } from '@/utils/time';

import { OfficialAvatar, VerifiedCheck } from './OfficialBadge';

/** The official chat, pinned at the top of the chat list. */
export function OfficialChatRow({ summary }: { summary: OfficialSummary }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${summary.name}, ${t('official.verified')}`}
      onPress={() => router.push('/official')}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <OfficialAvatar size={52} />
      <View style={styles.text}>
        <View style={styles.line}>
          <View style={styles.nameRow}>
            <MediumText fontSize={16} numberOfLines={1} style={styles.shrink}>
              {summary.name}
            </MediumText>
            <VerifiedCheck size={16} />
          </View>
          {summary.last ? (
            <RegularText fontSize={12} color={summary.unread > 0 ? colors.white : colors.gray}>
              {formatListTime(summary.last.createdAt)}
            </RegularText>
          ) : null}
        </View>
        <View style={styles.line}>
          <RegularText fontSize={14} color={colors.gray} numberOfLines={1} style={styles.shrink}>
            {summary.last?.text ?? t('official.welcome')}
          </RegularText>
          {summary.unread > 0 ? (
            <View style={styles.badge}>
              <MediumText fontSize={12} color={colors.black}>
                {summary.unread > 99 ? '99+' : summary.unread}
              </MediumText>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  text: { flex: 1, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pureWhite },
});
