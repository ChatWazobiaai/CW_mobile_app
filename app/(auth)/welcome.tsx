import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Avatar, BoldText, Button, MediumText, RegularText, Screen } from '@/components/ui';
import { listOtherAccounts } from '@/services/tokenStorage';
import { useAppDispatch } from '@/store/hooks';
import { switchAccount } from '@/store/slices/userSlice';
import { colors, radius } from '@/theme';
import type { User } from '@/types/shared';

const logo = require('../../assets/images/white.png');

/** First screen for signed-out users. */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  // Accounts still signed in on this phone (for example while adding another): one tap back in.
  const [saved, setSaved] = useState<User[]>([]);
  useFocusEffect(
    useCallback(() => {
      void listOtherAccounts().then(setSaved);
    }, []),
  );
  return (
    <Screen>
      <View style={styles.center}>
        <Image source={logo} style={styles.logo} resizeMode="contain" />
        <BoldText fontSize={32} center>
          {t('common.appName')}
        </BoldText>
        <RegularText fontSize={16} color={colors.gray} center style={styles.tagline}>
          {t('common.tagline')}
        </RegularText>
      </View>
      {saved.map((user) => (
        <Pressable
          key={user._id}
          accessibilityRole="button"
          onPress={() => {
            router.replace('/');
            void dispatch(switchAccount(user._id));
          }}
          style={({ pressed }) => [styles.saved, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Avatar uri={user.profilePictureUrl} name={user.username || user.phoneNumber} size={36} />
          <MediumText fontSize={15} numberOfLines={1} style={styles.flex}>
            {t('accounts.continueAs', { name: user.username || user.phoneNumber })}
          </MediumText>
        </Pressable>
      ))}
      <Button title={t('auth.getStarted')} onPress={() => router.push('/phone')} style={styles.button} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  logo: { width: 104, height: 106, marginBottom: 10 },
  tagline: { maxWidth: 280, lineHeight: 22 },
  button: { marginBottom: 12 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 10, borderRadius: radius.lg, backgroundColor: colors.card },
  flex: { flex: 1 },
});
