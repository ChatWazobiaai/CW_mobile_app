import { useRouter } from '@/hooks/useRouter';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/ui';
import { Brand } from '@/components/ui/Splash';
import { useAppSelector } from '@/store/hooks';

const background = require('../assets/images/welcome.png');
const MIN_SPLASH_MS = 300;

/** Dark splash. Shown while the saved session is restored, only long enough to avoid a flash. */
export default function SplashRoute() {
  const router = useRouter();
  const status = useAppSelector((state) => state.user.status);
  const hasName = useAppSelector((state) => Boolean(state.user.user?.username?.trim()));
  const hasEmail = useAppSelector((state) => Boolean(state.user.user?.email));
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setElapsed(true), MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!elapsed || status === 'loading') return;
    if (status === 'guest') router.replace('/welcome');
    else if (!hasName) router.replace('/username');
    else if (!hasEmail) router.replace('/email');
    else router.replace('/(tabs)');
  }, [elapsed, hasEmail, hasName, router, status]);

  return (
    <Screen background={background}>
      <View style={styles.center}>
        <Brand />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
