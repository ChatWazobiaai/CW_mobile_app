import { Play, X } from 'lucide-react-native';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { MediumText } from '@/components/ui';
import { colors, radius } from '@/theme';

export interface Tile {
  key: string;
  kind: 'image' | 'video';
  /** Image to show: the photo itself, or a video's poster (null when there is none yet). */
  preview: string | null;
  durationMs: number | null;
}

export function formatDuration(ms: number | null): string {
  if (!ms) return '';
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

interface TileProps {
  tile: Tile;
  size: number;
  label: string;
  onPress?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
}

/** One photo or video thumbnail, used in the draft tray and inside message bubbles. */
export function AttachmentTile({ tile, size, label, onPress, onRemove, removeLabel }: TileProps) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { width: size, height: size }, pressed ? styles.pressed : null]}
    >
      {tile.preview ? <Image source={{ uri: tile.preview }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
      {tile.kind === 'video' ? (
        <View style={styles.videoBadge}>
          <View style={styles.play}>
            <Play size={size > 90 ? 20 : 14} color={colors.black} fill={colors.black} />
          </View>
          {tile.durationMs ? (
            <MediumText fontSize={11} color={colors.white} style={styles.duration}>
              {formatDuration(tile.durationMs)}
            </MediumText>
          ) : null}
        </View>
      ) : null}
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel={removeLabel} onPress={onRemove} hitSlop={8} style={styles.remove}>
          <X size={12} color={colors.white} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceRaised },
  pressed: { opacity: 0.85 },
  videoBadge: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  duration: {
    position: 'absolute',
    right: 6,
    bottom: 5,
    backgroundColor: colors.overlay,
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    overflow: 'hidden',
  },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
