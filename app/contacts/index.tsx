import { useRouter } from '@/hooks/useRouter';
import { MessageSquareText, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ContactPicker } from '@/components/ContactPicker';
import { IconButton, Screen, ScreenHeader } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch } from '@/store/hooks';
import { openConversation } from '@/store/slices/conversationsSlice';
import { colors } from '@/theme';
import type { ContactEntry } from '@/types/shared';

/**
 * Everyone from the address book plus contacts added in the app. People already on
 * ChatWazobia can be messaged straight away; the rest can be invited.
 */
export default function ContactsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const [opening, setOpening] = useState(false);

  const message = async (contact: ContactEntry) => {
    if (!contact.contactUserId || opening) return;
    setOpening(true);
    const result = await dispatch(openConversation({ userId: contact.contactUserId }));
    setOpening(false);
    if (openConversation.fulfilled.match(result)) {
      router.push({ pathname: '/chat/[id]', params: { id: result.payload.messagesArrayID } });
    } else {
      toast.showError(result.payload);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title={t('contacts.title')}
        right={
          <IconButton label={t('contacts.add')} onPress={() => router.push('/contacts/new')} backgroundColor={colors.white}>
            <UserPlus size={20} color={colors.black} />
          </IconButton>
        }
      />
      <ContactPicker
        showInvites
        requestOnMount
        swipeToBlock
        emptyText={t('contacts.empty')}
        onPick={(contact) => {
          if (contact.contactUserId) router.push({ pathname: '/user/[id]', params: { id: contact.contactUserId } });
        }}
        renderActions={(contact) => (
          <IconButton label={t('profile.message')} onPress={() => void message(contact)} disabled={opening}>
            <MessageSquareText size={18} color={colors.white} />
          </IconButton>
        )}
      />
    </Screen>
  );
}
