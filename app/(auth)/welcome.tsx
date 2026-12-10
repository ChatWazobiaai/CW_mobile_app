import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View } from 'react-native';

import { BoldText, Button, RegularText, Screen } from '@/components/ui';
import { colors } from '@/theme';

const logo = require('../../assets/images/white.png');

/** First screen for signed-out users. */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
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
      <Button title={t('auth.getStarted')} onPress={() => router.push('/phone')} style={styles.button} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  logo: { width: 104, height: 106, marginBottom: 10 },
  tagline: { maxWidth: 280, lineHeight: 22 },
  button: { marginBottom: 12 },
});
