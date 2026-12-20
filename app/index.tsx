import { useRouter } from '@/hooks/useRouter';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/ui';
import { Brand } from '@/components/ui/Splash';
import { useAppSelector } from '@/store/hooks';

const background = require('../assets/images/welcome.png');

/** Dark splash. Shown only while the saved session is read from the phone. */
export default function SplashRoute() {
  const router = useRouter();
  const status = useAppSelector((state) => state.user.status);
  const hasName = useAppSelector((state) => Boolean(state.user.user?.username?.trim()));
  const hasEmail = useAppSelector((state) => Boolean(state.user.user?.email));
  // No extra wait: the app moves on the moment the saved session is read.
  useEffect(() => {
    if (status === 'loading') return;
    if (status === 'guest') router.replace('/welcome');
    else if (!hasName) router.replace('/username');
    else if (!hasEmail) router.replace('/email');
    else router.replace('/(tabs)');
  }, [hasEmail, hasName, router, status]);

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
