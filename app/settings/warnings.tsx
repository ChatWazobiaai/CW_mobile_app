import { ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BoldText, EmptyState, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { markWarningsRead, reloadWarnings, useWarnings } from '@/hooks/useModeration';
import { colors, radius } from '@/theme';

/** Warnings I received, from the team or after several reports. Opening this marks them read. */
export default function WarningsScreen() {
  const { t, i18n } = useTranslation();
  const { warnings } = useWarnings();

  useEffect(() => {
    void reloadWarnings()
      .then(() => markWarningsRead())
      .catch(() => undefined);
  }, []);

  return (
    <Screen>
      <ScreenHeader title={t('warnings.title')} />
      {warnings.length === 0 ? (
        <EmptyState icon={<ShieldCheck size={30} color={colors.switchOn} />} title={t('warnings.none')} message={t('warnings.noneHint')} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <RegularText fontSize={13} color={colors.gray}>
            {t('warnings.explain')}
          </RegularText>
          {warnings.map((warning) => (
            <View key={warning._id} style={[styles.card, warning.read ? null : styles.unread]}>
              <View style={styles.head}>
                <ShieldAlert size={18} color={colors.white} />
                <BoldText fontSize={15} style={styles.flex}>
                  {t(`report.reason.${warning.reason}`)}
                </BoldText>
                <RegularText fontSize={12} color={colors.gray}>
                  {new Date(warning.createdAt).toLocaleDateString(i18n.language)}
                </RegularText>
              </View>
              <RegularText fontSize={14}>{warning.source === 'auto' ? t('warnings.autoMessage') : warning.message}</RegularText>
              <MediumText fontSize={12} color={colors.gray}>
                {warning.source === 'auto' ? t('warnings.fromReports') : t('warnings.fromTeam')}
              </MediumText>
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingVertical: 12, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 8 },
  unread: { borderWidth: 1, borderColor: colors.white },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
