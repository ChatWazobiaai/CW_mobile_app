import { WifiOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useConnection } from '@/providers/SocketProvider';
import { colors, radius } from '@/theme';

import { ProgressBar } from './ProgressBar';
import { MediumText } from './Text';

/** Slim notice shown while the realtime connection is down. */
export function ConnectionBanner() {
  const { t } = useTranslation();
  const { status } = useConnection();
  if (status === 'connected') return null;
  return (
    <View style={styles.banner}>
      <View style={styles.row}>
        {status === 'offline' ? <WifiOff size={14} color={colors.black} /> : null}
        <MediumText fontSize={13} color={colors.black}>
          {status === 'offline' ? t('common.noInternet') : t('common.reconnecting')}
        </MediumText>
      </View>
      {status === 'connecting' ? (
        <ProgressBar height={3} color={colors.black} trackColor="rgba(0,0,0,0.12)" style={styles.bar} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  bar: { width: '40%', alignSelf: 'center' },
  banner: {
    gap: 6,
    backgroundColor: colors.grayLight,
    borderRadius: radius.md,
    paddingVertical: 6,
    marginBottom: 6,
  },
});
