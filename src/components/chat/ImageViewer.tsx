import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CachedImage, IconButton, MediumText } from '@/components/ui';
import { colors, radius } from '@/theme';

export interface ViewerMedia {
  url: string;
  kind: 'image' | 'video';
  /** View-once: shown from the network only, never kept on the phone. */
  once?: boolean;
}

type VideoModule = typeof import('expo-video');
let videoModule: VideoModule | null | undefined;

/** The video player, or null in an app built before it was added (then the app needs updating). */
function loadVideo(): VideoModule | null {
  if (videoModule === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      videoModule = require('expo-video') as VideoModule;
    } catch {
      videoModule = null;
    }
  }
  return videoModule;
}

function NativeVideo({ url, video }: { url: string; video: VideoModule }) {
  const player = video.useVideoPlayer(url, (created) => {
    created.play();
  });
  return <video.VideoView player={player} style={styles.media} contentFit="contain" nativeControls />;
}

function VideoPlayer({ url }: { url: string }) {
  const { t } = useTranslation();
  const video = loadVideo();
  if (!video) {
    return (
      <MediumText center color={colors.white} style={styles.unsupported}>
        {t('chat.videoNeedsUpdate')}
      </MediumText>
    );
  }
  return <NativeVideo url={url} video={video} />;
}

/** Full-screen photo or video. */
export function MediaViewer({ media, onClose }: { media: ViewerMedia | null; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={media !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        {media?.kind === 'video' ? (
          <VideoPlayer url={media.url} />
        ) : media?.once ? (
          <Image source={{ uri: media.url }} style={styles.media} resizeMode="contain" />
        ) : media ? (
          <CachedImage uri={media.url} style={styles.media} resizeMode="contain" />
        ) : null}
        {media?.once ? (
          <View style={[styles.onceTag, { top: insets.top + 18 }]}>
            <MediumText fontSize={13} color={colors.black}>
              {t('chat.viewOnceNotice')}
            </MediumText>
          </View>
        ) : null}
        {media?.once ? (
          // A view-once photo closes for good, so its close button is red and spelled out.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            hitSlop={8}
            onPress={onClose}
            style={({ pressed }) => [styles.close, styles.onceClose, { top: insets.top + 12, opacity: pressed ? 0.8 : 1 }]}
          >
            <X size={18} color={colors.pureWhite} strokeWidth={2.6} />
            <MediumText fontSize={14} color={colors.pureWhite}>
              {t('common.close')}
            </MediumText>
          </Pressable>
        ) : (
          <IconButton label={t('common.close')} onPress={onClose} style={[styles.close, { top: insets.top + 12 }]}>
            <X size={20} color={colors.white} />
          </IconButton>
        )}
      </View>
    </Modal>
  );
}

/** Full-screen photo (kept for existing callers). */
export function ImageViewer({ url, onClose }: { url: string | null; onClose: () => void }) {
  return <MediaViewer media={url ? { url, kind: 'image' } : null} onClose={onClose} />;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000000F2', justifyContent: 'center' },
  media: { width: '100%', height: '100%' },
  close: { position: 'absolute', right: 16 },
  onceClose: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#E5383B', borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10 },
  unsupported: { paddingHorizontal: 32 },
  onceTag: { position: 'absolute', left: 16, backgroundColor: colors.pureWhite, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
});
