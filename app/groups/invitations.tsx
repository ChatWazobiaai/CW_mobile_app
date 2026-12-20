import { Check, MailOpen, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Avatar, EmptyState, MediumText, ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useGroupInvitations } from '@/hooks/useGroupInvitations';
import { useRouter } from '@/hooks/useRouter';
import { errorMessage, type LocalErrorCode } from '@/i18n';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { useAppDispatch } from '@/store/hooks';
import { fetchConversations } from '@/store/slices/conversationsSlice';
import { colors } from '@/theme';
import type { GroupInvitation } from '@/types/shared';

/** Groups someone wanted to add me to; my setting asks me first. Accept to join, or decline. */
export default function GroupInvitationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { items, setItems, loaded } = useGroupInvitations();
  const [busy, setBusy] = useState<string | null>(null);

  const answer = async (item: GroupInvitation, accept: boolean) => {
    setBusy(item.group.groupId);
    try {
      const group = await api.answerGroupInvitation(item.group.groupId, accept);
      setItems((current) => current.filter((entry) => entry.group.groupId !== item.group.groupId));
      if (accept) {
        await dispatch(fetchConversations());
        router.push({ pathname: '/chat/[id]', params: { id: group.messagesArrayID } });
      }
    } catch (caught) {
      toast.error(errorMessage(toApiError(caught).code as LocalErrorCode));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <ScreenHeader title={t('groupInvite.invitations')} />
      {!loaded ? (
        <View style={styles.center}>
          <ProgressBar style={styles.loader} accessibilityLabel={t('common.loading')} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.group.groupId}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            items.length > 0 ? (
              <RegularText fontSize={13} color={colors.gray} style={styles.hint}>
                {t('groupInvite.invitationsHint')}
              </RegularText>
            ) : undefined
          }
          ListEmptyComponent={<EmptyState icon={<MailOpen size={30} color={colors.gray} />} title={t('groupInvite.noInvitations')} message={t('groupInvite.noInvitationsHint')} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Avatar uri={item.group.avatarUrl} name={item.group.name} size={48} />
              <View style={styles.flex}>
                <MediumText fontSize={16} numberOfLines={1}>
                  {item.group.name}
                </MediumText>
                <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
                  {t('groupInvite.invitedBy', { name: item.invitedBy.name })} · {t('groups.members', { count: item.group.memberCount })}
                </RegularText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('groupInvite.decline', { name: item.group.name })}
                disabled={busy !== null}
                onPress={() => void answer(item, false)}
                style={({ pressed }) => [styles.answer, { opacity: pressed ? 0.7 : 1 }]}
              >
                <X size={18} color={colors.white} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('groupInvite.accept', { name: item.group.name })}
                disabled={busy !== null}
                onPress={() => void answer(item, true)}
                style={({ pressed }) => [styles.answer, styles.answerYes, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Check size={18} color={colors.black} />
              </Pressable>
            </View>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loader: { width: 120 },
  list: { flexGrow: 1, paddingBottom: 24 },
  hint: { marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  answer: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  answerYes: { backgroundColor: colors.pureWhite },
});
