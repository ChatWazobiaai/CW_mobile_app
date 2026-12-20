import { useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ArrowRight, Ellipsis, Lock, RotateCw, Share2, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { WebView as WebViewType, WebViewNavigation } from 'react-native-webview';

import { LinkActionsSheet } from '@/components/browser/LinkActionsSheet';
import { loadWebView } from '@/components/browser/webView';
import { BoldText, MediumText, RegularText } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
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

/**
 * Web pages opened from ChatWazobia (links in chats, Terms, Privacy) stay inside the app: close at
 * the top left, the page's title and site in the middle, and a menu to open it in the phone's
 * browser, copy or share the link, or reload.
 */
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
  const [menu, setMenu] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const onNavigation = (state: WebViewNavigation) =>
    setNav({ url: state.url, title: state.title && state.title !== state.url ? state.title : '', canGoBack: state.canGoBack, canGoForward: state.canGoForward });
  const reload = () => {
    setFailed(false);
    web.current?.reload();
  };

  const secure = nav.url.startsWith('https://');
  const loading = progress > 0 && progress < 1;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <ToolButton label={t('common.close')} onPress={close}>
          <View style={styles.round}>
            <X size={20} color={colors.white} />
          </View>
        </ToolButton>
        <View style={styles.titleBox}>
          <BoldText fontSize={15} numberOfLines={1} center>
            {nav.title || domainOf(nav.url)}
          </BoldText>
          <View style={styles.domainRow}>
            {secure ? <Lock size={11} color={colors.gray} /> : null}
            <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
              {domainOf(nav.url)}
            </RegularText>
          </View>
        </View>
        <ToolButton label={t('browser.more')} onPress={() => setMenu(true)} disabled={!nav.url}>
          <View style={styles.round}>
            <Ellipsis size={20} color={colors.white} />
          </View>
        </ToolButton>
      </View>
      <View style={styles.progressTrack}>{loading ? <View style={[styles.progressFill, { width: `${Math.max(8, Math.round(progress * 100))}%` }]} /> : null}</View>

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
            <Pressable accessibilityRole="button" onPress={reload} style={styles.outlineButton}>
              <MediumText fontSize={14}>{t('common.retry')}</MediumText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(nav.url).catch(() => undefined)} style={styles.outlineButton}>
              <MediumText fontSize={14}>{t('browser.openOutside')}</MediumText>
            </Pressable>
          </View>
        ) : (
          <WebView
            ref={web}
            source={{ uri: startUrl }}
            style={styles.web}
            onNavigationStateChange={onNavigation}
            onLoadProgress={({ nativeEvent }) => setProgress(nativeEvent.progress)}
            onLoadEnd={() => setProgress(1)}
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
            allowsInlineMediaPlayback
            pullToRefreshEnabled
            sharedCookiesEnabled={false}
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
        <ToolButton label={t('browser.reload')} onPress={reload} disabled={!WebView || !startUrl}>
          <RotateCw size={20} color={colors.white} />
        </ToolButton>
        <ToolButton label={t('browser.share')} onPress={() => void Share.share({ message: nav.url, url: nav.url })} disabled={!nav.url}>
          <Share2 size={20} color={colors.white} />
        </ToolButton>
      </View>

      <LinkActionsSheet url={menu ? nav.url : null} onClose={() => setMenu(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 4 },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  titleBox: { flex: 1, alignItems: 'center', gap: 1 },
  domainRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tool: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { height: 2, backgroundColor: 'transparent' },
  progressFill: { height: 2, backgroundColor: '#25C26E', borderRadius: radius.pill },
  page: { flex: 1, backgroundColor: colors.pureWhite },
  web: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.black },
  outlineButton: { borderWidth: 1, borderColor: colors.gray65, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 10 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
