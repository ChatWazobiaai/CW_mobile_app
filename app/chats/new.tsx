import { useRouter } from '@/hooks/useRouter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, UserPlus, Users } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { ContactPicker } from '@/components/ContactPicker';
import { Button, IconButton, MediumText, Screen, ScreenHeader, TextField } from '@/components/ui';
import { errorMessage } from '@/i18n';
import { useAppDispatch } from '@/store/hooks';
import { openConversation } from '@/store/slices/conversationsSlice';
import { colors, radius } from '@/theme';
import type { ContactEntry } from '@/types/shared';

export default function NewChatScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [phone, setPhone] = useState('');
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async (target: { userId: string } | { phoneNumber: string }) => {
    if (opening) return;
    setOpening(true);
    setError(null);
    const result = await dispatch(openConversation(target));
    setOpening(false);
    if (openConversation.fulfilled.match(result)) {
      router.replace({ pathname: '/chat/[id]', params: { id: result.payload.messagesArrayID } });
    } else {
      setError(errorMessage(result.payload));
    }
  };

  const pick = (contact: ContactEntry) => {
    if (contact.contactUserId) void open({ userId: contact.contactUserId });
  };

  const digits = phone.replace(/\D/g, '');

  return (
    <Screen>
      <ScreenHeader
        title={t('chats.newChat')}
        right={
          <IconButton label={t('contacts.add')} onPress={() => router.push('/contacts/new')}>
            <UserPlus size={20} color={colors.white} />
          </IconButton>
        }
      />
        <ContactPicker
          showInvites
          onPick={pick}
          emptyText={t('chats.contactsHint')}
          header={
            <>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/groups/new')}
              style={({ pressed }) => [styles.groupRow, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={styles.groupIcon}>
                <Users size={20} color={colors.black} />
              </View>
              <View style={styles.flex}>
                <MediumText fontSize={16}>{t('groups.newGroup')}</MediumText>
                <MediumText fontSize={13} color={colors.gray}>
                  {t('groups.newGroupHint')}
                </MediumText>
              </View>
              <ChevronRight size={18} color={colors.gray} />
            </Pressable>
            <View style={styles.card}>
              <MediumText fontSize={14} color={colors.gray}>
                {t('chats.startByNumber')}
              </MediumText>
              <TextField
                label={t('auth.phoneLabel')}
                placeholder={t('auth.phonePlaceholder')}
                value={phone}
                onChangeText={(value) => {
                  setPhone(value.replace(/[^\d+\s()-]/g, ''));
                  setError(null);
                }}
                keyboardType="phone-pad"
                maxLength={20}
                error={error}
              />
              <Button
                compact
                title={t('chats.start')}
                loading={opening}
                disabled={digits.length < 8}
                onPress={() => void open({ phoneNumber: phone.trim() })}
              />
            </View>
            </>
          }
        />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, marginTop: 4 },
  groupIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, gap: 16, marginTop: 4 },
});
