import { useRouter } from '@/hooks/useRouter';
import { MessageSquareText, Phone, Video, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar, BoldText, MediumText, ProgressBar, Sheet } from '@/components/ui';
import { errorMessage } from '@/i18n';
import { useCall } from '@/providers/CallProvider';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch } from '@/store/hooks';
import { openConversation } from '@/store/slices/conversationsSlice';
import { colors, radius } from '@/theme';

export interface GamePlayer {
  userId: string;
  name: string;
  profilePictureUrl: string | null;
}

type Action = 'message' | 'audio' | 'video';

const ACTIONS: { key: Action; Icon: LucideIcon; label: string }[] = [
  { key: 'message', Icon: MessageSquareText, label: 'profile.message' },
  { key: 'audio', Icon: Phone, label: 'profile.voiceCall' },
  { key: 'video', Icon: Video, label: 'profile.videoCall' },
];

/** A player's avatar that opens a sheet to message or call them, used in online games. */
export function PlayerAvatar({ player, size = 40 }: { player: GamePlayer | null; size?: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { startCall } = useCall();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<Action | null>(null);

  const avatar = <Avatar uri={player?.profilePictureUrl ?? null} name={player?.name ?? ''} size={size} />;
  if (!player) return avatar;

  const run = async (action: Action) => {
    setBusy(action);
    // Opening the conversation gives the peer details a call needs and the chat id.
    const result = await dispatch(openConversation({ userId: player.userId }));
    setBusy(null);
    if (openConversation.rejected.match(result)) {
      toast.error(errorMessage(result.payload ?? 'UNKNOWN'));
      return;
    }
    const conversation = result.payload;
    setOpen(false);
    if (action === 'message') router.push({ pathname: '/chat/[id]', params: { id: conversation.messagesArrayID } });
    else void startCall(conversation.peer, action);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('games.playerOptions', { name: player.name })}
        hitSlop={6}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        {avatar}
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} closeLabel={t('common.close')}>
        <View style={styles.head}>
          <Avatar uri={player.profilePictureUrl} name={player.name} size={64} />
          <BoldText fontSize={20} center numberOfLines={2}>
            {player.name}
          </BoldText>
        </View>
        <View style={styles.actions}>
          {ACTIONS.map(({ key, Icon, label }) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              disabled={busy !== null}
              onPress={() => void run(key)}
              style={({ pressed }) => [styles.action, { opacity: pressed || (busy && busy !== key) ? 0.6 : 1 }]}
            >
              {busy === key ? <ProgressBar style={styles.loader} /> : <Icon size={22} color={colors.white} />}
              <MediumText fontSize={13} numberOfLines={1}>
                {t(label)}
              </MediumText>
            </Pressable>
          ))}
        </View>
        <MediumText fontSize={12} color={colors.gray} center>
          {t('games.playerOptionsHint')}
        </MediumText>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 16 },
  loader: { width: 22, height: 22 },
});
