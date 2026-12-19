import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { MessageSquareText, Phone, UserPlus, Video, type LucideIcon, Ban, Flag } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SharedItems } from '@/components/chat/SharedItems';
import { Avatar, BoldText, Button, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { errorMessage, type LocalErrorCode } from '@/i18n';
import { useCall } from '@/providers/CallProvider';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { openConversation } from '@/store/slices/conversationsSlice';
import { colors, radius } from '@/theme';
import { formatLastSeen } from '@/utils/time';
import { ReportSheet, type ReportTarget } from '@/components/moderation/ReportSheet';
import { blockUser, unblockUser, useBlocked } from '@/hooks/useModeration';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { codeOf } from '@/store/helpers';
import type { ConversationPeer } from '@/types/shared';

function Action({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon size={22} color={colors.white} />
      <MediumText fontSize={13} numberOfLines={1}>
        {label}
      </MediumText>
    </Pressable>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <RegularText fontSize={13} color={colors.gray}>
        {label}
      </RegularText>
      <MediumText fontSize={16} selectable>
        {value}
      </MediumText>
    </View>
  );
}

/** Another person's profile, opened from a chat header or the contacts list. */
export default function UserProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { startCall } = useCall();
  const params = useLocalSearchParams<{ id: string }>();
  const userId = typeof params.id === 'string' ? params.id : '';

  const conversation = useAppSelector((state) => state.conversations.items.find((item) => item.peer._id === userId));
  const contact = useAppSelector((state) => state.contacts.items.find((item) => item.contactUserId === userId));
  const [error, setError] = useState<LocalErrorCode | null>(null);
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const { isBlocked } = useBlocked();
  const dialog = useDialog();
  const toast = useToast();

  // Blocking asks first; unblocking happens at once.
  const toggleBlock = (who: ConversationPeer) => {
    if (isBlocked(who._id)) {
      void unblockUser(who._id)
        .then(() => toast.show(t('block.unblocked', { name: who.name }), 'success'))
        .catch((caught: unknown) => toast.showError(codeOf(caught)));
      return;
    }
    dialog.confirm({
      title: t('block.confirmTitle', { name: who.name }),
      message: t('block.confirmMessage'),
      confirmLabel: t('block.blockShort'),
      onConfirm: () =>
        void blockUser(who)
          .then(() => toast.show(t('block.blocked', { name: who.name }), 'success'))
          .catch((caught: unknown) => toast.showError(codeOf(caught))),
    });
  };

  // Opening the conversation is how the app learns about a person it has not chatted with yet.
  useEffect(() => {
    if (conversation || !userId) return;
    void dispatch(openConversation({ userId })).then((result) => {
      if (openConversation.rejected.match(result)) setError(result.payload ?? 'UNKNOWN');
    });
  }, [conversation, dispatch, userId]);

  const peer = conversation?.peer ?? null;

  if (!peer) {
    return (
      <Screen>
        <ScreenHeader title={t('profile.title')} />
        {error ? (
          <EmptyState icon={<UserPlus size={30} color={colors.white} />} title={errorMessage(error)} />
        ) : (
          <View style={styles.center}>
            <ProgressBar style={{ width: 120 }} accessibilityLabel={t('common.loading')} />
          </View>
        )}
      </Screen>
    );
  }

  const savedName = contact?.contactName.trim() ?? '';
  const showSavedName = savedName.length > 0 && savedName !== peer.name;

  return (
    <Screen>
      <ScreenHeader title={t('profile.title')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Avatar uri={peer.profilePictureUrl} name={peer.name} size={120} online={peer.online} />
          <BoldText fontSize={26} center numberOfLines={2}>
            {peer.name}
          </BoldText>
          <RegularText fontSize={14} color={colors.gray} center>
            {peer.online ? t('common.online') : formatLastSeen(peer.lastSeen)}
          </RegularText>
        </View>

        <View style={styles.actions}>
          <Action
            icon={MessageSquareText}
            label={t('profile.message')}
            onPress={() => router.dismissTo({ pathname: '/chat/[id]', params: { id: conversation?.messagesArrayID ?? '' } })}
          />
          <Action icon={Phone} label={t('profile.voiceCall')} onPress={() => void startCall(peer, 'audio')} />
          <Action icon={Video} label={t('profile.videoCall')} onPress={() => void startCall(peer, 'video')} />
        </View>

        <View style={styles.card}>
          <Field label={t('settings.phone')} value={peer.phoneNumber} />
          {showSavedName ? <Field label={t('profile.savedAs')} value={savedName} /> : null}
        </View>

        {conversation ? <SharedItems messagesArrayID={conversation.messagesArrayID} /> : null}

        {contact ? null : (
          <Button
            variant="outline"
            icon={<UserPlus size={20} color={colors.white} />}
            title={t('contacts.add')}
            onPress={() => router.push({ pathname: '/contacts/new', params: { name: peer.name, phone: peer.phoneNumber } })}
          />
        )}

        <View style={styles.safety}>
          <Button
            variant="outline"
            icon={<Ban size={18} color={colors.white} />}
            title={isBlocked(peer._id) ? t('block.unblock', { name: peer.name }) : t('block.block', { name: peer.name })}
            onPress={() => toggleBlock(peer)}
          />
          <Button variant="danger" icon={<Flag size={18} color={colors.white} />} title={t('report.userButton', { name: peer.name })} onPress={() => setReporting({ userId: peer._id, name: peer.name })} />
        </View>
      </ScrollView>
      <ReportSheet
        target={reporting}
        onClose={() => setReporting(null)}
        onReported={() => {
          if (!isBlocked(peer._id)) toggleBlock(peer);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 16, paddingBottom: 32, gap: 22 },
  safety: { gap: 10 },
  hero: { alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: 10 },
  action: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingVertical: 16,
    paddingHorizontal: 6,
  },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 16 },
  field: { paddingVertical: 14, gap: 4 },
});
