import { Archive, ArchiveRestore } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { SwipeRow, type SwipeAction } from '@/components/chat/SwipeRow';
import { Avatar, BoldText, EmptyState, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useRouter } from '@/hooks/useRouter';
import { useToast } from '@/providers/ToastProvider';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { updateProfile } from '@/store/slices/userSlice';
import { colors } from '@/theme';
import type { Conversation } from '@/types/shared';
import { messagePreview } from '@/utils/messages';
import { formatListTime } from '@/utils/time';

const NONE: string[] = [];
const NO_ACTIONS: SwipeAction[] = [];

/** Chats moved out of the main list. Swipe right on one to put it back. */
export default function ArchivedChatsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const archived = useAppSelector((state) => state.user.user?.archivedChats ?? NONE);
  const items = useAppSelector((state) => state.conversations.items);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const shown = useMemo(() => items.filter((item) => archived.includes(item.messagesArrayID)), [archived, items]);

  const unarchive = (item: Conversation) => {
    setOpenRow(null);
    void dispatch(updateProfile({ archivedChats: archived.filter((id) => id !== item.messagesArrayID) })).then((result) => {
      if (updateProfile.rejected.match(result)) toast.showError(result.payload);
      else toast.show(t('chats.unarchived', { name: item.peer.name }), 'info');
    });
  };

  const renderItem = ({ item }: { item: Conversation }) => {
    const id = item.messagesArrayID;
    const actions: SwipeAction[] = [{ key: 'unarchive', label: t('chats.unarchive'), icon: ArchiveRestore, onPress: () => unarchive(item) }];
    return (
      <SwipeRow left={actions} right={NO_ACTIONS} open={openRow === id ? 'left' : null} onOpenChange={(side) => setOpenRow(side ? id : null)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.peer.name}
          onPress={() => (openRow ? setOpenRow(null) : router.push({ pathname: '/chat/[id]', params: { id } }))}
          style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Avatar uri={item.peer.profilePictureUrl} name={item.peer.name} size={54} online={item.peer.online} />
          <View style={styles.text}>
            <View style={styles.line}>
              <BoldText fontSize={16} numberOfLines={1} style={styles.flex1}>
                {item.peer.name}
              </BoldText>
              <RegularText fontSize={12} color={item.unreadCount > 0 ? colors.primary : colors.gray}>
                {formatListTime(item.lastMessage?.createdAt ?? item.updatedAt)}
              </RegularText>
            </View>
            <View style={styles.line}>
              <RegularText fontSize={14} color={colors.gray} numberOfLines={1} style={styles.flex1}>
                {messagePreview(item.lastMessage)}
              </RegularText>
              {item.unreadCount > 0 ? (
                <View style={styles.badge} accessibilityLabel={t('chats.unread', { count: item.unreadCount })}>
                  <MediumText fontSize={12} color={colors.black}>
                    {item.unreadCount > 99 ? '99+' : item.unreadCount}
                  </MediumText>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
      </SwipeRow>
    );
  };

  return (
    <Screen>
      <ScreenHeader title={t('chats.archivedTitle')} />
      <FlatList
        data={shown}
        keyExtractor={(item) => item.messagesArrayID}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          shown.length > 0 ? (
            <RegularText fontSize={13} color={colors.gray} style={styles.hint}>
              {t('chats.archivedHint')}
            </RegularText>
          ) : undefined
        }
        ListEmptyComponent={<EmptyState icon={<Archive size={30} color={colors.gray} />} title={t('chats.archivedEmpty')} message={t('chats.archivedEmptyHint')} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingBottom: 24 },
  hint: { marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  text: { flex: 1, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex1: { flex: 1 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
