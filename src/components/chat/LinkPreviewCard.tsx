import { Link2 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { BoldText, CachedImage, RegularText } from '@/components/ui';
import { useLinkPreview } from '@/hooks/useLinkPreview';
import { colors, radius } from '@/theme';

/** A rich card for the first link in a message: picture, title, description and site. */
export function LinkPreviewCard({ url, mine, onOpen, onLongPress }: { url: string; mine: boolean; onOpen: (url: string) => void; onLongPress?: (url: string) => void }) {
  const preview = useLinkPreview(url);
  const text = mine ? colors.pureWhite : colors.black;
  const sub = mine ? '#FFFFFFB3' : '#00000099';
  const domain = preview?.domain ?? (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  })();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={preview?.title ?? domain}
      onPress={() => onOpen(url)}
      onLongPress={onLongPress ? () => onLongPress(url) : undefined}
      style={({ pressed }) => [styles.card, { backgroundColor: mine ? '#FFFFFF1F' : '#0000000D', opacity: pressed ? 0.8 : 1 }]}
    >
      {preview?.image ? <CachedImage uri={preview.image} style={styles.image} resizeMode="cover" /> : null}
      <View style={styles.body}>
        {preview?.title ? (
          <BoldText fontSize={14} color={text} numberOfLines={2}>
            {preview.title}
          </BoldText>
        ) : null}
        {preview?.description ? (
          <RegularText fontSize={12} color={sub} numberOfLines={2}>
            {preview.description}
          </RegularText>
        ) : null}
        <View style={styles.domainRow}>
          <Link2 size={12} color={sub} />
          <RegularText fontSize={12} color={sub} numberOfLines={1}>
            {preview?.siteName && preview.siteName.toLowerCase() !== domain ? `${preview.siteName} · ${domain}` : domain}
          </RegularText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 8, borderRadius: radius.md, overflow: 'hidden', maxWidth: 280 },
  image: { width: '100%', height: 140 },
  body: { padding: 10, gap: 4 },
  domainRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
