import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { useTranslation } from 'react-i18next';

import { ContactPicker } from '@/components/ContactPicker';
import { Screen, ScreenHeader } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { sendMessage } from '@/store/slices/messagesSlice';
import { peerIdOf } from '@/utils/messages';

/** Picks someone from my contacts and shares them in the chat as a card. */
export default function ShareContactScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useAppSelector((state) => state.user.user?._id ?? '');
  const conversation = useAppSelector((state) => state.conversations.items.find((item) => item.messagesArrayID === id));

  return (
    <Screen>
      <ScreenHeader title={t('chat.shareContact')} />
      <ContactPicker
        pickAll
        recentFirst
        showInvites
        requestOnMount
        emptyText={t('contacts.empty')}
        onPick={(contact) => {
          const receiverId = conversation?.peer._id ?? peerIdOf(id, userId) ?? '';
          router.back();
          void dispatch(
            sendMessage({
              messagesArrayID: id,
              senderId: userId,
              receiverId,
              type: 'text',
              text: contact.contactName,
              contact: {
                name: contact.contactName,
                phoneNumber: contact.phoneNumber,
                ...(contact.contactUserId ? { userId: contact.contactUserId } : {}),
              },
            }),
          )
            .unwrap()
            .catch((code: Parameters<typeof toast.showError>[0]) => toast.showError(code));
        }}
      />
    </Screen>
  );
}
