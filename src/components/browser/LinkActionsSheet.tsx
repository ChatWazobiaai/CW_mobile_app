import * as Clipboard from 'expo-clipboard';
import { Compass, Copy, ExternalLink, Share2, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';

import { MediumText, RegularText, Sheet } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { colors, radius } from '@/theme';

const domainOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

function Row({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.cardStrong : 'transparent' }]}>
      <View style={styles.icon}>
        <Icon size={18} color={colors.white} />
      </View>
      <MediumText fontSize={15}>{label}</MediumText>
    </Pressable>
  );
}

/**
 * What to do with a link: open it here (the in-app browser), in the phone's browser, copy or share.
 * `onOpenHere` is left out where the link is already open here (the browser's own menu).
 */
export function LinkActionsSheet({ url, onClose, onOpenHere, extra }: { url: string | null; onClose: () => void; onOpenHere?: (url: string) => void; extra?: React.ReactNode }) {
  const { t } = useTranslation();
  const toast = useToast();
  const then = (work: (link: string) => void) => () => {
    if (!url) return;
    const link = url;
    onClose();
    work(link);
  };
  return (
    <Sheet visible={url !== null} onClose={onClose} closeLabel={t('common.close')}>
      {url ? (
        <>
          <View style={styles.head}>
            <MediumText fontSize={16} numberOfLines={1}>
              {domainOf(url)}
            </MediumText>
            <RegularText fontSize={12} color={colors.gray} numberOfLines={2}>
              {url}
            </RegularText>
          </View>
          <View style={styles.card}>
            {onOpenHere ? <Row icon={Compass} label={t('browser.openHere')} onPress={then(onOpenHere)} /> : null}
            <Row icon={ExternalLink} label={t('browser.openOutside')} onPress={then((link) => void Linking.openURL(link).catch(() => undefined))} />
            <Row
              icon={Copy}
              label={t('browser.copyLink')}
              onPress={then((link) => void Clipboard.setStringAsync(link).then(() => toast.show(t('browser.copied'), 'success')))}
            />
            <Row icon={Share2} label={t('browser.shareVia')} onPress={then((link) => void Share.share({ message: link, url: link }))} />
            {extra}
          </View>
        </>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { gap: 2, paddingHorizontal: 4 },
  card: { borderRadius: radius.lg, backgroundColor: colors.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 54 },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardStrong },
});
