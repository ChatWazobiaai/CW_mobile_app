import '@/i18n';
import { ScreenGuard } from '@/components/ScreenGuard';

import { useFonts } from 'expo-font';
import { Stack, useSegments } from 'expo-router';
import { useNavigationSettled, useRouter } from '@/hooks/useRouter';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

import { usePushNotifications } from '@/hooks/usePushNotifications';
import { CallProvider } from '@/providers/CallProvider';
import { GroupCallProvider } from '@/providers/GroupCallProvider';
import { DialogProvider } from '@/providers/DialogProvider';
import { useTapIncoming } from '@/hooks/useTapIncoming';
import { useTapPresence } from '@/hooks/useTapPresence';
import { ScheduleProvider } from '@/providers/ScheduleProvider';
import { SocketProvider } from '@/providers/SocketProvider';
import { CreditsProvider } from '@/providers/CreditsProvider';
import { StudioJobsProvider } from '@/providers/StudioJobsProvider';
import { ToastProvider } from '@/providers/ToastProvider';
import { store } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchLanguages, hydratePreferences } from '@/store/slices/preferencesSlice';
import { bootstrapSession } from '@/store/slices/userSlice';
import { colors, fontFiles } from '@/theme';
import { WarningWatcher } from '@/components/moderation/WarningWatcher';

void SplashScreen.preventAutoHideAsync();

/** Sends the user to the right area whenever the session state changes. */
function useSessionRouting(ready: boolean): void {
  const router = useRouter();
  useNavigationSettled();
  const segments: string[] = useSegments();
  const status = useAppSelector((state) => state.user.status);
  const hasName = useAppSelector((state) => Boolean(state.user.user?.username?.trim()));
  const hasEmail = useAppSelector((state) => Boolean(state.user.user?.email));

  useEffect(() => {
    if (!ready || status === 'loading') return;
    const area = segments[0];
    const inAuth = area === '(auth)';
    const atSplash = area === undefined;
    if (status === 'guest') {
      if (!inAuth && !atSplash) router.replace('/welcome');
      return;
    }
    if (!hasName) {
      if (segments[1] !== 'username') router.replace('/username');
      return;
    }
    // Every account needs a verified email, so nobody can open throwaway accounts.
    if (!hasEmail) {
      if (segments[1] !== 'email' && segments[1] !== 'email-code') router.replace('/email');
      return;
    }
    if (inAuth) router.replace('/(tabs)');
  }, [hasEmail, hasName, ready, router, segments, status]);
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const dispatch = useAppDispatch();
  const status = useAppSelector((state) => state.user.status);

  useEffect(() => {
    void dispatch(hydratePreferences());
    void dispatch(bootstrapSession());
  }, [dispatch]);

  useEffect(() => {
    if (status === 'authenticated') void dispatch(fetchLanguages());
  }, [dispatch, status]);

  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync();
  }, [fontsReady]);

  useSessionRouting(fontsReady);
  const hasName = useAppSelector((state) => Boolean(state.user.user?.username?.trim()));
  usePushNotifications(fontsReady && status === 'authenticated' && hasName);
  useTapIncoming(fontsReady && status === 'authenticated' && hasName);
  const findable = useAppSelector((state) => state.user.user?.tapDiscoverable ?? true);
  useTapPresence(fontsReady && status === 'authenticated' && hasName && findable);

  if (!fontsReady) return <View style={{ flex: 1, backgroundColor: colors.black }} />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.black },
        animation: 'slide_from_right',
        // Screens underneath don't redraw on every socket update while hidden; they catch up on return.
        freezeOnBlur: true,
      }}
    >
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="call/[id]" options={{ animation: 'fade', gestureEnabled: false, freezeOnBlur: false }} />
      <Stack.Screen name="browser" options={{ animation: 'slide_from_bottom', gestureEnabled: true, gestureDirection: 'vertical', fullScreenGestureEnabled: false }} />
      <Stack.Screen name="guide" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="sabi-talk" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
      <Stack.Screen name="checkout" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
      <Stack.Screen name="group-call" options={{ animation: 'fade', gestureEnabled: false, freezeOnBlur: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  return (
    <Provider store={store}>
      {/* Known from the first frame, so screens don't jump once the notch and home bar are measured. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="light" />
        <ToastProvider>
          <DialogProvider>
            <SocketProvider>
              <CallProvider>
              <GroupCallProvider>
                <ScheduleProvider>
                  <StudioJobsProvider>
                    <CreditsProvider>
                      <RootNavigator fontsReady={fontsLoaded || fontError !== null} />
                      <WarningWatcher />
                      <ScreenGuard />
                    </CreditsProvider>
                  </StudioJobsProvider>
                </ScheduleProvider>
              </GroupCallProvider>
              </CallProvider>
            </SocketProvider>
          </DialogProvider>
        </ToastProvider>
      </SafeAreaProvider>
    </Provider>
  );
}
