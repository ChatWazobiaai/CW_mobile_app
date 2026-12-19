import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ProgressBar, Screen, ScreenHeader } from '@/components/ui';
import { API_URL } from '@/services/config';
import { colors } from '@/theme';
import { IdCard } from 'lucide-react-native';

/** Profile links (NFC taps, shares): chatwazobiaai.com/p/<username> opens the profile screen. */
export default function ProfileLinkScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key: string }>();
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!key) {
      setMissing(true);
      return;
    }
    let alive = true;
    fetch(`${API_URL}/api/public/profiles/${encodeURIComponent(key)}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('missing'))))
      .then((body: { data?: { profile?: { userId: string } } }) => {
        const userId = body.data?.profile?.userId;
        if (!alive) return;
        if (userId) router.replace({ pathname: '/pro-profile/[id]', params: { id: userId } });
        else setMissing(true);
      })
      .catch(() => alive && setMissing(true));
    return () => {
      alive = false;
    };
  }, [key, router]);

  return (
    <Screen>
      <ScreenHeader title={t('proProfile.title')} />
      {missing ? (
        <EmptyState icon={<IdCard size={30} color={colors.white} />} title={t('proProfile.unavailable')} />
      ) : (
        <View style={styles.center}>
          <ProgressBar style={{ width: 120 }} accessibilityLabel={t('common.loading')} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
