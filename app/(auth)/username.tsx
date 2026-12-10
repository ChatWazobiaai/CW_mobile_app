import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { AuthScaffold } from '@/components/AuthScaffold';
import { useProfileForm } from '@/components/ProfileForm';
import { MediumText } from '@/components/ui';
import { useAppDispatch } from '@/store/hooks';
import { logoutUser } from '@/store/slices/userSlice';
import { colors } from '@/theme';

export default function UsernameScreen() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  // The root layout moves on to the home screen once the name is saved.
  const { fields, button } = useProfileForm({ submitLabel: t('auth.finish') });
  return (
    <AuthScaffold
      step={3}
      title={t('auth.usernameTitle')}
      subtitle={t('auth.usernameSubtitle')}
      canGoBack={false}
      footer={button}
    >
      {fields}
      <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void dispatch(logoutUser())} style={styles.switch}>
        <MediumText fontSize={14} color={colors.gray}>
          {t('auth.useAnotherNumber')}
        </MediumText>
      </Pressable>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  switch: { alignSelf: 'center' },
});
