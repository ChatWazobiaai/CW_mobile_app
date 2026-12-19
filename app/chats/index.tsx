import { useFocusEffect, useRouter } from 'expo-router';
import { MessageSquarePlus, MessagesSquare, Mic, Image as ImageIcon, Phone, PhoneMissed, Video } from 'lucide-react-native';
import { callLogTitle, formatCallDuration } from '@/components/chat/CallLogRow';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, StyleSheet, View, Platform } from 'react-native';

import {
  Avatar,
  BoldText,
  Button,
  ConnectionBanner,
  EmptyState,
  IconButton,
  MediumText,
  RegularText,
  Screen,
  ScreenHeader,
  SearchField,
  ShimmerList,
} from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchConversations } from '@/store/slices/conversationsSlice';
import { colors } from '@/theme';
import type { Conversation } from '@/types/shared';
import { messagePreview } from '@/utils/messages';
import { formatListTime } from '@/utils/time';

export default function ChatsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);
  const { items, loaded, typing } = useAppSelector((state) => state.conversations);
  const [query, setQuery] = useState('');
  // Matches the contact's name or phone, or the last message, ignoring case and accents.
  const shown = useMemo(() => {
    const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();
    const needle = fold(query.trim());
    if (!needle) return items;
    return items.filter((item) =>
      [item.peer.name, item.peer.phoneNumber ?? '', messagePreview(item.lastMessage)].some((field) => fold(field).includes(needle)),
    );
  }, [items, query]);

  // Only a pull gesture shows the spinner; background reloads on focus stay silent.
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await dispatch(fetchConversations());
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      void dispatch(fetchConversations());
    }, [dispatch]),
  );

  const open = (conversation: Conversation) =>
    router.push({ pathname: '/chat/[id]', params: { id: conversation.messagesArrayID } });

  const renderItem = ({ item }: { item: Conversation }) => {
    const last = item.lastMessage;
    const isTyping = typing[item.messagesArrayID] === true;
    const mine = last?.senderId === userId;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.peer.name}
        onPress={() => open(item)}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Avatar uri={item.peer.profilePictureUrl} name={item.peer.name} size={54} online={item.peer.online} />
        <View style={styles.text}>
          <View style={styles.line}>
            <BoldText fontSize={16} numberOfLines={1} style={styles.name}>
              {item.peer.name}
            </BoldText>
            <RegularText fontSize={12} color={item.unreadCount > 0 ? colors.primary : colors.gray}>
              {formatListTime(last?.createdAt ?? item.updatedAt)}
            </RegularText>
          </View>
          <View style={styles.line}>
            <View style={styles.preview}>
              {!isTyping && last?.type === 'voice' ? <Mic size={14} color={colors.gray} /> : null}
              {!isTyping && last?.type === 'image' ? <ImageIcon size={14} color={colors.gray} /> : null}
              {!isTyping && last?.callLog && !last.deleteTrue ? (
                last.callLog.type === 'video' ? <Video size={14} color={colors.gray} /> : last.callLog.outcome === 'missed' && !mine ? <PhoneMissed size={14} color={colors.gray} /> : <Phone size={14} color={colors.gray} />
              ) : null}
              <RegularText
                fontSize={14}
                color={isTyping ? colors.primary : colors.gray}
                numberOfLines={1}
                style={styles.previewText}
              >
                {isTyping
                  ? t('chat.typing')
                  : last?.callLog && !last.deleteTrue
                    ? `${callLogTitle(last.callLog, mine, t)}${last.callLog.outcome === 'completed' ? ` · ${formatCallDuration(last.callLog.durationSeconds)}` : ''}`
                    : `${mine && last ? `${t('common.you')}: ` : ''}${messagePreview(last)}`}
              </RegularText>
            </View>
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
    );
  };

  return (
    <Screen>
      <ScreenHeader
        title={t('chats.title')}
        right={
          <IconButton label={t('chats.newChat')} onPress={() => router.push('/chats/new')} backgroundColor={colors.primary}>
            <MessageSquarePlus size={20} color={colors.black} />
          </IconButton>
        }
      />
      <ConnectionBanner />
      {items.length > 0 ? (
        <View style={styles.search}>
          <SearchField value={query} onChangeText={setQuery} placeholder={t('chats.searchChats')} clearLabel={t('chats.clearSearch')} />
        </View>
      ) : null}
      <FlatList
        data={shown}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.messagesArrayID}
        renderItem={renderItem}
        // Fewer off-screen rows kept alive: long histories open and scroll lighter.
        initialNumToRender={14}
        maxToRenderPerBatch={10}
        windowSize={11}
        removeClippedSubviews={Platform.OS === 'android'}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          loaded && items.length > 0 ? (
            <EmptyState icon={<MessagesSquare size={30} color={colors.gray} />} title={t('chats.noMatches')} message={t('chats.noMatchesHint', { query: query.trim() })} />
          ) : loaded ? (
            <EmptyState
              icon={<MessagesSquare size={30} color={colors.primary} />}
              title={t('chats.empty')}
              message={t('chats.emptyHint')}
              action={<Button variant="primary" title={t('chats.newChat')} onPress={() => router.push('/chats/new')} />}
            />
          ) : (
            <ShimmerList rows={8} />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingBottom: 24 },
  search: { marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  text: { flex: 1, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1 },
  preview: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  previewText: { flexShrink: 1 },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
