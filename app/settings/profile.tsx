import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ProfileForm } from '@/components/ProfileForm';
import { KeyboardScreen, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { useAppSelector } from '@/store/hooks';
import { colors, radius } from '@/theme';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const phone = useAppSelector((state) => state.user.user?.phoneNumber ?? '');
  return (
    <Screen>
      <ScreenHeader title={t('settings.profile')} />
      <KeyboardScreen>
        <View style={styles.body}>
          <ProfileForm submitLabel={t('common.save')} onSaved={() => toast.show(t('settings.saved'), 'success')} />
          <View style={styles.phone}>
            <RegularText fontSize={13} color={colors.gray}>
              {t('settings.phone')}
            </RegularText>
            <MediumText fontSize={16}>{phone}</MediumText>
          </View>
        </View>
      </KeyboardScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 22, paddingTop: 24 },
  phone: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 4 },
});
