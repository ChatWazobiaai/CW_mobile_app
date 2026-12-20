import { MessageSquareText, Phone, Plus, ShieldAlert, Video, X } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar, Button, EmptyState, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
import { useCall } from '@/providers/CallProvider';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { openConversation } from '@/store/slices/conversationsSlice';
import { updateProfile } from '@/store/slices/userSlice';
import { colors, radius } from '@/theme';
import { MAX_EMERGENCY } from '@/utils/emergency';
import type { Conversation } from '@/types/shared';


const DANGER = '#E5383B';
const NONE: string[] = [];

/** The people to reach at once: a tap starts a chat, a voice call or a video call. */
export default function EmergencyContactsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const { startCall } = useCall();
  const ids = useAppSelector((state) => state.user.user?.emergencyContacts ?? NONE);
  const conversations = useAppSelector((state) => state.conversations.items);

  // Each contact needs its chat (for the name, photo and chat id); open any the app hasn't loaded.
  useEffect(() => {
    for (const id of ids) {
      if (!conversations.some((item) => item.peer._id === id)) void dispatch(openConversation({ userId: id }));
    }
  }, [conversations, dispatch, ids]);

  const remove = (conversation: Conversation) =>
    dialog.confirm({
      title: t('emergency.removeTitle', { name: conversation.peer.name }),
      message: t('emergency.removeMessage'),
      confirmLabel: t('emergency.remove'),
      onConfirm: () =>
        void dispatch(updateProfile({ emergencyContacts: ids.filter((id) => id !== conversation.peer._id) })).then((result) => {
          if (updateProfile.rejected.match(result)) toast.showError(result.payload);
        }),
    });

  const people = ids.map((id) => ({ id, conversation: conversations.find((item) => item.peer._id === id) ?? null }));

  return (
    <Screen>
      <ScreenHeader title={t('emergency.title')} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.banner}>
          <View style={styles.bannerIcon}>
            <ShieldAlert size={22} color={colors.pureWhite} />
          </View>
          <RegularText fontSize={14} color={colors.gray} style={styles.flex}>
            {t('emergency.intro', { count: MAX_EMERGENCY })}
          </RegularText>
        </View>

        {people.length === 0 ? (
          <EmptyState icon={<ShieldAlert size={30} color={colors.white} />} title={t('emergency.empty')} />
        ) : (
          people.map(({ id, conversation }) => {
            const peer = conversation?.peer;
            return (
              <View key={id} style={styles.card}>
                <View style={styles.who}>
                  <Avatar uri={peer?.profilePictureUrl ?? null} name={peer?.name ?? '…'} size={52} online={peer?.online} />
                  <View style={styles.flex}>
                    <MediumText fontSize={17} numberOfLines={1}>
                      {peer?.name ?? t('common.loading')}
                    </MediumText>
                    {peer?.phoneNumber ? (
                      <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
                        {peer.phoneNumber}
                      </RegularText>
                    ) : null}
                  </View>
                  {conversation ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('emergency.removeTitle', { name: conversation.peer.name })}
                      hitSlop={10}
                      onPress={() => remove(conversation)}
                      style={({ pressed }) => [styles.remove, pressed ? styles.pressed : null]}
                    >
                      <X size={16} color={colors.white} />
                    </Pressable>
                  ) : null}
                </View>
                <View style={styles.actions}>
                  <Quick
                    icon={<MessageSquareText size={20} color={colors.black} />}
                    label={t('emergency.chat')}
                    light
                    disabled={!conversation}
                    onPress={() => conversation && router.push({ pathname: '/chat/[id]', params: { id: conversation.messagesArrayID } })}
                  />
                  <Quick
                    icon={<Phone size={20} color={colors.pureWhite} />}
                    label={t('emergency.call')}
                    danger
                    disabled={!peer}
                    onPress={() => peer && void startCall(peer, 'audio')}
                  />
                  <Quick
                    icon={<Video size={20} color={colors.white} />}
                    label={t('emergency.video')}
                    disabled={!peer}
                    onPress={() => peer && void startCall(peer, 'video')}
                  />
                </View>
              </View>
            );
          })
        )}

        {ids.length < MAX_EMERGENCY ? (
          <Button
            title={t('emergency.add')}
            icon={<Plus size={18} color={colors.black} />}
            onPress={() => router.push('/emergency/add')}
            style={styles.add}
          />
        ) : (
          <RegularText fontSize={13} color={colors.gray} center>
            {t('emergency.full', { count: MAX_EMERGENCY })}
          </RegularText>
        )}
      </ScrollView>
    </Screen>
  );
}

function Quick({
  icon,
  label,
  onPress,
  disabled,
  light = false,
  danger = false,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  disabled: boolean;
  light?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.quick, light ? styles.quickLight : danger ? styles.quickDanger : null, pressed || disabled ? styles.pressed : null]}
    >
      {icon}
      <MediumText fontSize={13} color={light ? colors.black : colors.pureWhite}>
        {label}
      </MediumText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  flex: { flex: 1 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.card },
  bannerIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: DANGER, alignItems: 'center', justifyContent: 'center' },
  card: { padding: 14, gap: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  remove: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 8 },
  quick: { flex: 1, height: 52, borderRadius: radius.pill, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  quickLight: { backgroundColor: colors.pureWhite },
  quickDanger: { backgroundColor: DANGER },
  pressed: { opacity: 0.6 },
  add: { marginTop: 4 },
});
