import { useRouter } from '@/hooks/useRouter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ContactPicker } from '@/components/ContactPicker';
import { MediumText, ProgressBar, Screen, ScreenHeader } from '@/components/ui';
import { ayoOnline } from '@/games/ayo/online';
import { errorMessage, type LocalErrorCode } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { toApiError } from '@/services/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { openConversation } from '@/store/slices/conversationsSlice';
import { sendMessage } from '@/store/slices/messagesSlice';
import { colors } from '@/theme';
import { gameColors } from '@/games/theme';
import type { ContactEntry } from '@/types/shared';

/** Pick a contact, open an Ayo table for the two of you, and send them the invite in chat. */
export default function AyoInviteScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const myId = useAppSelector((state) => state.user.user?._id ?? '');
  const [sending, setSending] = useState<string | null>(null);

  const invite = async (contact: ContactEntry) => {
    if (!contact.contactUserId || sending) return;
    setSending(contact.contactUserId);
    try {
      const opened = await dispatch(openConversation({ userId: contact.contactUserId }));
      if (!openConversation.fulfilled.match(opened)) throw new Error(errorMessage(opened.payload));
      const table = await ayoOnline.create();
      if (!table.code) throw new Error(t('games.inviteClosed'));
      const sent = await dispatch(
        sendMessage({
          messagesArrayID: opened.payload.messagesArrayID,
          senderId: myId,
          receiverId: contact.contactUserId,
          type: 'text',
          text: t('games.inviteText', { code: table.code }),
          gameInvite: { game: 'ayo', code: table.code },
        }),
      );
      if (sendMessage.rejected.match(sent)) throw new Error(errorMessage((sent.payload ?? 'NETWORK_ERROR') as LocalErrorCode));
      toast.show(t('games.inviteSent', { name: contact.contactName }), 'success');
      router.replace({ pathname: '/games/ayo/play', params: { mode: 'online' } });
    } catch (error) {
      toast.show(error instanceof Error && !(error as { code?: string }).code ? error.message : errorMessage(toApiError(error).code as LocalErrorCode), 'error');
    } finally {
      setSending(null);
    }
  };

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.inviteTitle')} subtitle={t('games.ayoTitle')} />
      {sending ? (
        <View style={styles.busy}>
          <ProgressBar style={styles.bar} accessibilityLabel={t('common.loading')} />
          <MediumText fontSize={14} color={colors.gray}>
            {t('games.inviting')}
          </MediumText>
        </View>
      ) : null}
      <ContactPicker showInvites={false} onPick={(contact) => void invite(contact)} emptyText={t('games.inviteEmpty')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  busy: { alignItems: 'center', gap: 8, paddingVertical: 12 },
  bar: { width: 120 },
});
