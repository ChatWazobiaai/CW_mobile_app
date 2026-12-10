import { Image, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme';

import { BoldText, MediumText } from './Text';

const logo = require('../../../assets/images/white.png');

/** Logo, product name and tagline, as on the splash reference. */
export function Brand({ tint = colors.white }: { tint?: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.brand}>
      <Image source={logo} style={styles.logo} resizeMode="contain" />
      <BoldText fontSize={30} color={tint} center>
        {t('common.appName')}
      </BoldText>
      <MediumText fontSize={15} color={tint === colors.white ? colors.gray : tint} center>
        {t('common.tagline')}
      </MediumText>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', gap: 10 },
  logo: { width: 96, height: 98, marginBottom: 8 },
});
