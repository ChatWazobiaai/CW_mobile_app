import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { ArrowLeft, ArrowRight, ExternalLink, Lock, RotateCw, Share2, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { WebView as WebViewType, WebViewNavigation } from 'react-native-webview';

import { loadWebView } from '@/components/browser/webView';
import { BoldText, MediumText, RegularText } from '@/components/ui';
import { colors, radius } from '@/theme';

const domainOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

function ToolButton({ label, onPress, disabled = false, children }: { label: string; onPress: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, { opacity: disabled ? 0.3 : pressed ? 0.6 : 1 }]}
    >
      {children}
    </Pressable>
  );
}

/** Web pages opened from ChatWazobia (links in chats, Terms, Privacy) stay inside the app. */
export default function BrowserScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ url: string; title?: string }>();
  const startUrl = typeof params.url === 'string' && /^https?:\/\//i.test(params.url) ? params.url : null;
  const WebView = loadWebView();
  const web = useRef<WebViewType>(null);
  const [nav, setNav] = useState<{ url: string; title: string; canGoBack: boolean; canGoForward: boolean }>({
    url: startUrl ?? '',
    title: typeof params.title === 'string' ? params.title : '',
    canGoBack: false,
    canGoForward: false,
  });
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const onNavigation = (state: WebViewNavigation) =>
    setNav({ url: state.url, title: state.title && state.title !== state.url ? state.title : '', canGoBack: state.canGoBack, canGoForward: state.canGoForward });

  const secure = nav.url.startsWith('https://');

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <ToolButton label={t('common.close')} onPress={close}>
          <X size={22} color={colors.white} />
        </ToolButton>
        <View style={styles.titleBox}>
          <BoldText fontSize={15} numberOfLines={1}>
            {nav.title || domainOf(nav.url)}
          </BoldText>
          <View style={styles.domainRow}>
            {secure ? <Lock size={11} color={colors.gray} /> : null}
            <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
              {domainOf(nav.url)}
            </RegularText>
          </View>
        </View>
        <ToolButton label={t('browser.share')} onPress={() => void Share.share({ message: nav.url })} disabled={!nav.url}>
          <Share2 size={20} color={colors.white} />
        </ToolButton>
      </View>
      <View style={styles.progressTrack}>
        {progress > 0 && progress < 1 ? <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} /> : null}
      </View>

      <View style={styles.page}>
        {!startUrl ? (
          <View style={styles.center}>
            <RegularText center color={colors.gray}>
              {t('browser.badLink')}
            </RegularText>
          </View>
        ) : !WebView ? (
          <View style={styles.center}>
            <RegularText center color={colors.gray}>
              {t('browser.needsUpdate')}
            </RegularText>
            <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(startUrl)} style={styles.outlineButton}>
              <MediumText fontSize={14}>{t('browser.openOutside')}</MediumText>
            </Pressable>
          </View>
        ) : failed ? (
          <View style={styles.center}>
            <BoldText fontSize={17} center>
              {t('browser.failedTitle')}
            </BoldText>
            <RegularText center color={colors.gray}>
              {domainOf(nav.url)}
            </RegularText>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setFailed(false);
                web.current?.reload();
              }}
              style={styles.outlineButton}
            >
              <MediumText fontSize={14}>{t('common.retry')}</MediumText>
            </Pressable>
          </View>
        ) : (
          <WebView
            ref={web}
            source={{ uri: startUrl }}
            style={styles.web}
            onNavigationStateChange={onNavigation}
            onLoadProgress={({ nativeEvent }) => setProgress(nativeEvent.progress)}
            onError={() => setFailed(true)}
            // Pages may only open web links here; other schemes go to their own apps.
            originWhitelist={['http://*', 'https://*']}
            onShouldStartLoadWithRequest={(request) => {
              if (/^https?:\/\//i.test(request.url) || request.url === 'about:blank') return true;
              void Linking.openURL(request.url).catch(() => undefined);
              return false;
            }}
            setSupportMultipleWindows={false}
            allowsBackForwardNavigationGestures
            pullToRefreshEnabled
            sharedCookiesEnabled={false}
            incognito={false}
            javaScriptCanOpenWindowsAutomatically={false}
          />
        )}
      </View>

      <View style={styles.toolbar}>
        <ToolButton label={t('browser.back')} onPress={() => web.current?.goBack()} disabled={!nav.canGoBack}>
          <ArrowLeft size={22} color={colors.white} />
        </ToolButton>
        <ToolButton label={t('browser.forward')} onPress={() => web.current?.goForward()} disabled={!nav.canGoForward}>
          <ArrowRight size={22} color={colors.white} />
        </ToolButton>
        <ToolButton
          label={t('browser.reload')}
          onPress={() => {
            setFailed(false);
            web.current?.reload();
          }}
          disabled={!WebView || !startUrl}
        >
          <RotateCw size={20} color={colors.white} />
        </ToolButton>
        <ToolButton label={t('browser.openOutside')} onPress={() => void Linking.openURL(nav.url)} disabled={!nav.url}>
          <ExternalLink size={20} color={colors.white} />
        </ToolButton>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 6 },
  titleBox: { flex: 1, alignItems: 'center' },
  domainRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tool: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { height: 2, backgroundColor: colors.card },
  progressFill: { height: 2, backgroundColor: colors.white },
  page: { flex: 1, backgroundColor: colors.pureWhite },
  web: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.black },
  outlineButton: { borderWidth: 1, borderColor: colors.gray65, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 10 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.card },
});
