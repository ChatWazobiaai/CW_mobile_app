import { ImageIcon, Link2, Mic, Pause, Play } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { MediumText, ProgressBar, RegularText, CachedImage } from '@/components/ui';
import { api } from '@/services/api';
import { togglePlayback, usePlayback } from '@/services/audioPlayback';
import { colors, radius } from '@/theme';
import type { Message } from '@/types/shared';
import { formatDay, formatDuration } from '@/utils/time';

import { useRouter } from '@/hooks/useRouter';
import { openLink } from '@/services/openLink';
import { MediaViewer, type ViewerMedia } from './ImageViewer';

type Kind = 'media' | 'voice' | 'links';

const TABS: { kind: Kind; Icon: typeof Mic }[] = [
  { kind: 'media', Icon: ImageIcon },
  { kind: 'voice', Icon: Mic },
  { kind: 'links', Icon: Link2 },
];

const LINK = /https?:\/\/\S+/i;

function VoiceRow({ message }: { message: Message }) {
  const { t } = useTranslation();
  const key = `shared:${message.messageId}`;
  const playback = usePlayback(key);
  const url = message.media?.url;
  const length = playback.durationMs || message.media?.durationMs || 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={playback.playing ? t('chat.pause') : t('chat.play')}
      disabled={!url}
      onPress={() => url && void togglePlayback(key, url)}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.play}>{playback.playing ? <Pause size={18} color={colors.black} /> : <Play size={18} color={colors.black} />}</View>
      <View style={styles.flex}>
        <MediumText fontSize={15} numberOfLines={1}>
          {message.transcription?.status === 'done' && message.transcription.text ? message.transcription.text : t('chats.voiceNote')}
        </MediumText>
        <RegularText fontSize={12} color={colors.gray}>
          {formatDay(message.timestamp)} · {formatDuration(playback.playing ? playback.positionMs : length)}
        </RegularText>
      </View>
    </Pressable>
  );
}

function LinkRow({ message }: { message: Message }) {
  const router = useRouter();
  const url = message.text.match(LINK)?.[0] ?? '';
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={url}
      onPress={() => openLink(router, url)}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.linkIcon}>
        <Link2 size={18} color={colors.white} />
      </View>
      <View style={styles.flex}>
        <MediumText fontSize={15} numberOfLines={1} color={colors.primary}>
          {url}
        </MediumText>
        <RegularText fontSize={12} color={colors.gray} numberOfLines={1}>
          {formatDay(message.timestamp)} · {message.text}
        </RegularText>
      </View>
    </Pressable>
  );
}

/** Photos, voice notes and links shared in a conversation, loaded from the server a page at a time. */
export function SharedItems({ messagesArrayID }: { messagesArrayID: string }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [kind, setKind] = useState<Kind>('media');
  const [items, setItems] = useState<Record<Kind, Message[] | null>>({ media: null, voice: null, links: null });
  const [more, setMore] = useState<Record<Kind, boolean>>({ media: true, voice: true, links: true });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [viewing, setViewing] = useState<ViewerMedia | null>(null);

  const load = useCallback(
    async (which: Kind, older: boolean) => {
      setBusy(true);
      setFailed(false);
      try {
        const current = items[which] ?? [];
        const before = older && current.length ? new Date(current[current.length - 1]!.timestamp).toISOString() : undefined;
        const page = await api.getShared(messagesArrayID, which, before);
        setItems((all) => ({ ...all, [which]: older ? [...(all[which] ?? []), ...page] : page }));
        setMore((all) => ({ ...all, [which]: page.length >= 60 }));
      } catch {
        setFailed(true);
      } finally {
        setBusy(false);
      }
    },
    [items, messagesArrayID],
  );

  useEffect(() => {
    if (items[kind] === null && !busy) void load(kind, false);
    // Loads each tab once, when first shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const list = items[kind];
  const tile = (width - 32 - 8) / 3;

  return (
    <View style={styles.box}>
      <MediumText fontSize={13} color={colors.gray}>
        {t('profile.shared')}
      </MediumText>
      <View style={styles.tabs}>
        {TABS.map(({ kind: option, Icon }) => {
          const on = option === kind;
          return (
            <Pressable
              key={option}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setKind(option)}
              style={[styles.tab, on ? styles.tabOn : null]}
            >
              <Icon size={16} color={on ? colors.black : colors.white} />
              <MediumText fontSize={13} color={on ? colors.black : colors.white}>
                {t(`profile.sharedKind.${option}`)}
              </MediumText>
            </Pressable>
          );
        })}
      </View>

      {list === null ? (
        busy ? (
          <ProgressBar style={styles.loader} accessibilityLabel={t('common.loading')} />
        ) : failed ? (
          <Pressable accessibilityRole="button" onPress={() => void load(kind, false)}>
            <RegularText fontSize={14} color={colors.gray} center>
              {t('profile.sharedFailed')}
            </RegularText>
          </Pressable>
        ) : null
      ) : list.length === 0 ? (
        <RegularText fontSize={14} color={colors.gray} center style={styles.empty}>
          {t(`profile.sharedEmpty.${kind}`)}
        </RegularText>
      ) : kind === 'media' ? (
        <View style={styles.grid}>
          {list.map((message) =>
            message.media?.url ? (
              <Pressable
                key={message.messageId}
                accessibilityRole="imagebutton"
                accessibilityLabel={message.text || t(message.type === 'video' ? 'chats.video' : 'chats.photo')}
                onPress={() => setViewing({ url: message.media!.url, kind: message.type === 'video' ? 'video' : 'image' })}
              >
                <CachedImage
                  uri={message.type === 'video' ? message.media.posterUrl : message.media.url}
                  style={{ width: tile, height: tile, borderRadius: radius.sm, backgroundColor: colors.card }}
                />
                {message.type === 'video' ? (
                  <View style={styles.tilePlay}>
                    <Play size={16} color={colors.black} fill={colors.black} />
                  </View>
                ) : null}
              </Pressable>
            ) : null,
          )}
        </View>
      ) : (
        <View style={styles.rows}>
          {list.map((message) => (kind === 'voice' ? <VoiceRow key={message.messageId} message={message} /> : <LinkRow key={message.messageId} message={message} />))}
        </View>
      )}

      {list && list.length > 0 && more[kind] ? (
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void load(kind, true)} style={styles.moreButton}>
          <MediumText fontSize={14} color={colors.primary}>
            {t('profile.sharedMore')}
          </MediumText>
        </Pressable>
      ) : null}

      <MediaViewer media={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  tilePlay: { position: 'absolute', top: '50%', left: '50%', marginTop: -16, marginLeft: -16, width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFFE6', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  box: { gap: 12 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.card },
  tabOn: { backgroundColor: colors.white },
  loader: { width: 120, alignSelf: 'center' },
  empty: { paddingVertical: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  rows: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  play: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  linkIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  moreButton: { alignSelf: 'center', paddingVertical: 8 },
});
