import { Ban } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar, EmptyState, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { unblockUser, useBlocked } from '@/hooks/useModeration';
import { useToast } from '@/providers/ToastProvider';
import { codeOf } from '@/store/helpers';
import { colors } from '@/theme';

/** People I blocked, with unblock. */
export default function BlockedScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const { blocked } = useBlocked();

  return (
    <Screen>
      <ScreenHeader title={t('block.listTitle')} />
      {blocked.length === 0 ? (
        <EmptyState icon={<Ban size={30} color={colors.white} />} title={t('block.none')} message={t('block.noneHint')} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {blocked.map((peer) => (
            <View key={peer._id} style={styles.row}>
              <Avatar userId={peer._id} uri={peer.profilePictureUrl} name={peer.name} size={44} />
              <View style={styles.flex}>
                <MediumText fontSize={16} numberOfLines={1}>
                  {peer.name}
                </MediumText>
                <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
                  {peer.phoneNumber}
                </RegularText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('block.unblock', { name: peer.name })}
                style={({ pressed }) => [styles.unblock, { opacity: pressed ? 0.7 : 1 }]}
                onPress={() =>
                  void unblockUser(peer._id)
                    .then(() => toast.show(t('block.unblocked', { name: peer.name }), 'success'))
                    .catch((caught: unknown) => toast.showError(codeOf(caught)))
                }
              >
                <MediumText fontSize={14}>{t('block.unblockShort')}</MediumText>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingVertical: 12, gap: 6 },
  unblock: { borderWidth: 1, borderColor: colors.gray65, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
