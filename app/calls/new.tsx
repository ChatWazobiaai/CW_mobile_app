import { Phone, Video } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ContactPicker } from '@/components/ContactPicker';
import { IconButton, Screen, ScreenHeader } from '@/components/ui';
import { useCall } from '@/providers/CallProvider';
import { colors } from '@/theme';
import type { CallType, ContactEntry, ConversationPeer } from '@/types/shared';

function toPeer(contact: ContactEntry): ConversationPeer | null {
  if (!contact.contactUserId) return null;
  return {
    _id: contact.contactUserId,
    name: contact.contactName,
    phoneNumber: contact.phoneNumber,
    profilePictureUrl: contact.contactImage,
    online: contact.online,
    lastSeen: contact.lastSeen,
  };
}

export default function NewCallScreen() {
  const { t } = useTranslation();
  const { startCall } = useCall();
  const params = useLocalSearchParams<{ type?: string }>();
  const preferred: CallType = params.type === 'video' ? 'video' : 'audio';

  const call = (contact: ContactEntry, type: CallType) => {
    const peer = toPeer(contact);
    if (peer) void startCall(peer, type);
  };

  return (
    <Screen>
      <ScreenHeader title={t('calls.newCall')} subtitle={t('calls.selectContact')} />
      <ContactPicker
        showInvites={false}
        recentFirst
        onPick={(contact) => call(contact, preferred)}
        emptyText={t('calls.noContacts')}
        renderActions={(contact) => (
          <View style={styles.actions}>
            <IconButton label={t('calls.newVoice')} onPress={() => call(contact, 'audio')} backgroundColor={colors.primaryFaded}>
              <Phone size={18} color={colors.primary} />
            </IconButton>
            <IconButton label={t('calls.newVideo')} onPress={() => call(contact, 'video')} backgroundColor={colors.primaryFaded}>
              <Video size={18} color={colors.primary} />
            </IconButton>
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8 },
});
