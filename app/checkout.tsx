import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { ShieldCheck, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import type { WebViewNavigation } from 'react-native-webview';

import { loadWebView } from '@/components/browser/webView';
import { BoldText, MediumText, RegularText, Screen } from '@/components/ui';
import { useCredits } from '@/providers/CreditsProvider';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { colors } from '@/theme';

/** Paystack's payment page inside the app. When it sends the person back, the page closes and the payment is checked. */
export default function CheckoutScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { refresh } = useCredits();
  const params = useLocalSearchParams<{ url: string; reference: string; returnUrl: string }>();
  const WebView = loadWebView();
  const [checking, setChecking] = useState(false);
  const done = useRef(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/pricing'));

  const finish = async () => {
    if (done.current) return;
    done.current = true;
    setChecking(true);
    try {
      await api.billingVerify(params.reference);
      refresh();
      toast.show(t('billing.paid'), 'success');
    } catch (error) {
      // Not paid (or not yet): nothing was charged that we know of.
      const code = toApiError(error).code;
      toast.show(code === 'BILLING_FAILED' ? t('billing.notFinished') : t(`errors.${code}`, { defaultValue: t('billing.notFinished') }), 'warning');
    }
    leave();
  };

  // Paystack's page goes back to our return address when payment is finished (or cancelled).
  const watch = (request: WebViewNavigation) => {
    if (params.returnUrl && request.url.startsWith(params.returnUrl)) {
      void finish();
      return false;
    }
    return true;
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.top}>
        <View style={styles.secure}>
          <ShieldCheck size={16} color={colors.white} />
          <MediumText fontSize={13} color={colors.white} numberOfLines={1}>
            {t('billing.secure')}
          </MediumText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          // Closing still checks: the person may have paid and then closed the page.
          onPress={() => void finish()}
          hitSlop={8}
          style={styles.close}
        >
          <X size={20} color={colors.white} />
        </Pressable>
      </View>
      {checking ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.white} />
          <RegularText fontSize={14} color={colors.gray}>
            {t('billing.checking')}
          </RegularText>
        </View>
      ) : WebView && params.url ? (
        <View style={styles.page}>
          <WebView
            source={{ uri: params.url }}
            onShouldStartLoadWithRequest={watch}
            onNavigationStateChange={(state) => {
              if (params.returnUrl && state.url.startsWith(params.returnUrl)) void finish();
            }}
            startInLoadingState
            renderLoading={() => (
              <View style={[StyleSheet.absoluteFill, styles.center]}>
                <ActivityIndicator color={colors.black} />
              </View>
            )}
            style={styles.web}
          />
        </View>
      ) : (
        // A build without the web view: pay in the phone's browser, then come back.
        <View style={styles.center}>
          <BoldText fontSize={18} center>
            {t('billing.openBrowser')}
          </BoldText>
          <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(params.url)} style={styles.browserButton}>
            <MediumText fontSize={15} color={colors.black}>
              {t('billing.payNow')}
            </MediumText>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => void finish()}>
            <MediumText fontSize={14} color={colors.gray}>
              {t('billing.iPaid')}
            </MediumText>
          </Pressable>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  secure: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  page: { flex: 1, borderRadius: 18, overflow: 'hidden', marginBottom: 8 },
  web: { flex: 1, backgroundColor: colors.pureWhite },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 24 },
  browserButton: { height: 48, paddingHorizontal: 24, borderRadius: 24, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
});
