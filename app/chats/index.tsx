import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Archive, MailPlus, Bell, BellOff, ChevronRight, Ellipsis, EyeOff, LockKeyhole, MessagesSquare, SquarePen, Mic, Image as ImageIcon, Phone, PhoneMissed, Pin, Star, Video } from 'lucide-react-native';
import { ChatActionsSheet } from '@/components/chat/ChatActionsSheet';
import { useGroupInvitations } from '@/hooks/useGroupInvitations';
import { OfficialChatRow } from '@/components/official/OfficialChatRow';
import { useOfficial } from '@/hooks/useOfficial';
import { SwipeRow, type SwipeAction } from '@/components/chat/SwipeRow';
import { callLogTitle, formatCallDuration } from '@/components/chat/CallLogRow';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { conversationRemoved, fetchConversations } from '@/store/slices/conversationsSlice';
import { setUser, updateProfile } from '@/store/slices/userSlice';
import { api } from '@/services/api';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { codeOf } from '@/store/helpers';
import { colors } from '@/theme';
import type { Conversation, ConversationPeer } from '@/types/shared';
import { ReportSheet, type ReportTarget } from '@/components/moderation/ReportSheet';
import { blockUser, unblockUser, useBlocked } from '@/hooks/useModeration';
import { messagePreview } from '@/utils/messages';
import { formatListTime } from '@/utils/time';

const NONE: string[] = [];
const NO_ACTIONS: SwipeAction[] = [];
const NO_MUTES: Record<string, string> = {};
/** Same limit the server keeps. */
const MAX_PINNED = 5;

/** Height of the Hidden chats row that waits above the list. */
const HIDDEN_ROW_HEIGHT = 56;

const NO_CHATS: Conversation[] = [];

export default function ChatsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.user.user?._id ?? null);
  const { items, loaded, typing, recording } = useAppSelector((state) => state.conversations);
  const [query, setQuery] = useState('');
  const [hiddenMatches, setHiddenMatches] = useState<Conversation[]>(NO_CHATS);
  const searchHasPhrase = useAppSelector((state) => Boolean(state.user.user?.hasHiddenPhrase && state.user.user.hiddenChatCount > 0));
  // Once typing pauses, the search text is checked against my phrase (phrases are at least 4 characters).
  useEffect(() => {
    const text = query.trim();
    if (!searchHasPhrase || text.length < 4) {
      setHiddenMatches(NO_CHATS);
      return;
    }
    let current = true;
    const timer = setTimeout(() => {
      api
        .probeHiddenChats(text)
        .then((found) => {
          if (current) setHiddenMatches(found.length ? found : NO_CHATS);
        })
        .catch(() => {
          if (current) setHiddenMatches(NO_CHATS);
        });
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, searchHasPhrase]);
  const dialog = useDialog();
  const { isBlocked } = useBlocked();
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const toast = useToast();
  const pinned = useAppSelector((state) => state.user.user?.pinnedChats ?? NONE);
  const favourites = useAppSelector((state) => state.user.user?.favouriteChats ?? NONE);
  const mutedChats = useAppSelector((state) => state.user.user?.mutedChats ?? NO_MUTES);
  const archived = useAppSelector((state) => state.user.user?.archivedChats ?? NONE);
  // The chat whose More sheet is open.
  const [moreFor, setMoreFor] = useState<Conversation | null>(null);
  const [filter, setFilter] = useState<'all' | 'favourites'>('all');
  // One row open at a time: opening another closes the last.
  const [openRow, setOpenRow] = useState<{ id: string; side: 'left' | 'right' } | null>(null);
  // Matches the contact's name or phone, or the last message, ignoring case and accents.
  // Pinned chats come first, in the order they were pinned; the rest stay newest first.
  const shown = useMemo(() => {
    const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();
    const needle = fold(query.trim());
    const matching = items.filter(
      (item) =>
        // Archived chats live on their own screen, but a search still finds them.
        (!archived.includes(item.messagesArrayID) || Boolean(needle)) &&
        (filter === 'all' || favourites.includes(item.messagesArrayID)) &&
        (!needle || [item.peer.name, item.peer.phoneNumber ?? '', messagePreview(item.lastMessage)].some((field) => fold(field).includes(needle))),
    );
    const rank = (item: Conversation) => {
      const index = pinned.indexOf(item.messagesArrayID);
      return index === -1 ? Number.MAX_SAFE_INTEGER : index;
    };
    // Typing my secret phrase in the search shows my hidden chats on top.
    return [...hiddenMatches, ...[...matching].sort((a, b) => rank(a) - rank(b))];
  }, [archived, favourites, filter, hiddenMatches, items, pinned, query]);

  const isMuted = (id: string) => {
    const until = mutedChats[id];
    return Boolean(until && new Date(until).getTime() > Date.now());
  };

  const saveLists = (changes: { pinnedChats?: string[]; favouriteChats?: string[]; archivedChats?: string[] }) => {
    void dispatch(updateProfile(changes)).then((result) => {
      if (updateProfile.rejected.match(result)) toast.showError(result.payload);
    });
  };
  const togglePin = (id: string) => {
    if (pinned.includes(id)) saveLists({ pinnedChats: pinned.filter((item) => item !== id) });
    else if (pinned.length >= MAX_PINNED) toast.show(t('chats.pinLimit', { count: MAX_PINNED }), 'info');
    else saveLists({ pinnedChats: [id, ...pinned] });
  };
  const toggleFavourite = (id: string) =>
    saveLists({ favouriteChats: favourites.includes(id) ? favourites.filter((item) => item !== id) : [id, ...favourites] });

  const toggleArchive = (item: Conversation) => {
    const id = item.messagesArrayID;
    if (archived.includes(id)) {
      saveLists({ archivedChats: archived.filter((entry) => entry !== id) });
      toast.show(t('chats.unarchived', { name: item.peer.name }), 'info');
    } else {
      // An archived chat leaves the top of the list too.
      saveLists({ archivedChats: [id, ...archived], pinnedChats: pinned.filter((entry) => entry !== id) });
      toast.show(t('chats.archivedToast', { name: item.peer.name }), 'info');
    }
  };

  const mute = (id: string, until: string | null) => {
    void api
      .muteChat(id, until)
      .then((user) => dispatch(setUser(user)))
      .catch((error: unknown) => toast.showError(codeOf(error)));
  };
  const chooseMute = (item: Conversation) => {
    if (isMuted(item.messagesArrayID)) {
      mute(item.messagesArrayID, null);
      return;
    }
    const hour = 60 * 60 * 1000;
    const choices: { label: string; ms: number }[] = [
      { label: t('chats.mute12h'), ms: 12 * hour },
      { label: t('chats.mute1d'), ms: 24 * hour },
      { label: t('chats.mute3d'), ms: 3 * 24 * hour },
      { label: t('chats.mute7d'), ms: 7 * 24 * hour },
      { label: t('chats.mute1m'), ms: 30 * 24 * hour },
      { label: t('chats.mute1y'), ms: 365 * 24 * hour },
    ];
    dialog.show({
      title: t('chats.muteTitle'),
      message: item.peer.name,
      actions: [
        ...choices.map((choice) => ({ label: choice.label, onPress: () => mute(item.messagesArrayID, new Date(Date.now() + choice.ms).toISOString()) })),
        { label: t('common.cancel'), style: 'cancel' as const },
      ],
    });
  };
  const hideChat = (item: Conversation) => {
    // Off the list straight away; the chat and its messages stay, and come back with a new message.
    dispatch(conversationRemoved(item.messagesArrayID));
    toast.show(t('chats.hidden', { name: item.peer.name }), 'info');
    void api
      .hideChat(item.messagesArrayID)
      .then((user) => dispatch(setUser(user)))
      .catch((error: unknown) => {
        toast.showError(codeOf(error));
        void dispatch(fetchConversations());
      });
  };
  const confirmBlock = (peer: ConversationPeer) =>
    dialog.confirm({
      title: t('block.confirmTitle', { name: peer.name }),
      message: t('block.confirmMessage'),
      confirmLabel: t('block.blockShort'),
      onConfirm: () =>
        void blockUser(peer)
          .then(() => toast.show(t('block.blocked', { name: peer.name }), 'success'))
          .catch((error: unknown) => toast.showError(codeOf(error))),
    });

  const confirmLeave = (item: Conversation) =>
    dialog.confirm({
      title: t('groups.leaveTitle', { name: item.peer.name }),
      message: t('groups.leaveMessage'),
      confirmLabel: t('groups.leave'),
      onConfirm: () => {
        if (!item.group || !userId) return;
        void api
          .removeGroupMember(item.group._id, userId)
          .then(() => dispatch(conversationRemoved(item.messagesArrayID)))
          .catch((error: unknown) => toast.showError(codeOf(error)));
      },
    });

  const confirmDelete = (item: Conversation) =>
    dialog.confirm({
      title: t('chats.deleteTitle'),
      message: t('chats.deleteBody', { name: item.peer.name }),
      confirmLabel: t('chats.delete'),
      onConfirm: () => {
        void api
          .deleteChat(item.messagesArrayID)
          .then((user) => {
            dispatch(setUser(user));
            dispatch(conversationRemoved(item.messagesArrayID));
          })
          .catch((error: unknown) => toast.showError(codeOf(error)));
      },
    });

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

  const hasPhrase = useAppSelector((state) => state.user.user?.hasHiddenPhrase ?? false);
  const hiddenCount = useAppSelector((state) => state.user.user?.hiddenChatCount ?? 0);
  const listRef = useRef<FlatList<Conversation>>(null);
  const tuckedAway = useRef(false);
  // However short the list, it can always scroll the Hidden chats row out of sight.
  const [listHeight, setListHeight] = useState(0);
  const hiddenRow =
    // With a phrase set there is no sign of hidden chats here: they show only when the phrase is typed in the search.
    hiddenCount > 0 && (!hasPhrase || hiddenMatches.length > 0) ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('hidden.title')}
        onPress={() => router.push('/chats/hidden')}
        style={({ pressed }) => [styles.hiddenRow, { opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={styles.hiddenIcon}>{hasPhrase ? <LockKeyhole size={18} color={colors.white} /> : <EyeOff size={18} color={colors.white} />}</View>
        <MediumText fontSize={15} style={styles.flex1}>
          {t('hidden.title')}
        </MediumText>
        {/* With a phrase set, not even the count gives them away. */}
        {!hasPhrase && hiddenCount > 0 ? (
          <RegularText fontSize={13} color={colors.gray}>
            {hiddenCount}
          </RegularText>
        ) : null}
      </Pressable>
    ) : null;

  const invitations = useGroupInvitations();
  const official = useOfficial();
  // The official chat sits at the top of the plain list; a search hides it like any other row.
  const officialRow = official.summary?.visible && !query.trim() && filter === 'all' ? <OfficialChatRow summary={official.summary} /> : null;
  const invitationsRow =
    invitations.items.length > 0 && !query.trim() ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('groupInvite.invitations')}
        onPress={() => router.push('/groups/invitations')}
        style={({ pressed }) => [styles.hiddenRow, { opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={[styles.hiddenIcon, styles.inviteIcon]}>
          <MailPlus size={18} color={colors.black} />
        </View>
        <MediumText fontSize={15} style={styles.flex1}>
          {t('groupInvite.invitations')}
        </MediumText>
        <View style={styles.badge}>
          <MediumText fontSize={12} color={colors.black}>
            {invitations.items.length}
          </MediumText>
        </View>
        <ChevronRight size={18} color={colors.gray} />
      </Pressable>
    ) : null;

  const archivedCount = useMemo(() => items.filter((item) => archived.includes(item.messagesArrayID)).length, [archived, items]);
  const archivedRow =
    archivedCount > 0 && !query.trim() && filter === 'all' ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('chats.archivedTitle')}
        onPress={() => router.push('/chats/archived')}
        style={({ pressed }) => [styles.hiddenRow, { opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={styles.hiddenIcon}>
          <Archive size={18} color={colors.white} />
        </View>
        <MediumText fontSize={15} style={styles.flex1}>
          {t('chats.archivedTitle')}
        </MediumText>
        <RegularText fontSize={13} color={colors.gray}>
          {archivedCount}
        </RegularText>
        <ChevronRight size={18} color={colors.gray} />
      </Pressable>
    ) : null;

  const open = (conversation: Conversation) =>
    router.push({ pathname: '/chat/[id]', params: { id: conversation.messagesArrayID } });

  const renderItem = ({ item }: { item: Conversation }) => {
    const last = item.lastMessage;
    const isRecording = recording[item.messagesArrayID] === true;
    const isTyping = isRecording || typing[item.messagesArrayID] === true;
    const mine = last?.senderId === userId;
    const id = item.messagesArrayID;
    const isPinned = pinned.includes(id);
    const isFavourite = favourites.includes(id);
    const muted = isMuted(id);
    // Swipe left: just Mute and More; everything else is in the More sheet.
    const swipeActions: SwipeAction[] = [
      { key: 'mute', label: t(muted ? 'chats.unmute' : 'chats.mute'), icon: muted ? Bell : BellOff, onPress: () => chooseMute(item) },
      { key: 'more', label: t('chats.more'), icon: Ellipsis, onPress: () => setMoreFor(item) },
    ];
    return (
      <SwipeRow
        left={NO_ACTIONS}
        right={swipeActions}
        open={openRow?.id === id ? openRow.side : null}
        onOpenChange={(side) => setOpenRow(side ? { id, side } : null)}
      >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.peer.name}
        onPress={() => (openRow ? setOpenRow(null) : open(item))}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Avatar userId={item.peer._id} uri={item.peer.profilePictureUrl} name={item.peer.name} size={54} online={item.peer.online} />
        <View style={styles.text}>
          <View style={styles.line}>
            <BoldText fontSize={16} numberOfLines={1} style={styles.name} color={item.peer.deleted ? colors.gray : colors.white}>
              {item.peer.name}
            </BoldText>
            {item.peer.deleted ? (
              <View style={styles.deletedTag}>
                <MediumText fontSize={11} color={colors.gray}>
                  {t('chat.accountDeleted')}
                </MediumText>
              </View>
            ) : null}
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
                {isRecording
                  ? t('chat.recordingVoice')
                  : isTyping
                  ? t('chat.typing')
                  : last?.callLog && !last.deleteTrue
                    ? `${callLogTitle(last.callLog, mine, t)}${last.callLog.outcome === 'completed' ? ` · ${formatCallDuration(last.callLog.durationSeconds)}` : ''}`
                    : `${mine && last ? `${t('common.you')}: ` : ''}${messagePreview(last)}`}
              </RegularText>
            </View>
            {muted ? <BellOff size={15} color={colors.gray} accessibilityLabel={t('chats.mutedLabel')} /> : null}
            {isFavourite ? <Star size={15} color={colors.gray} accessibilityLabel={t('chats.favourite')} /> : null}
            {isPinned ? <Pin size={15} color={colors.gray} accessibilityLabel={t('chats.pinned')} /> : null}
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
      <ScreenHeader
        title={t('chats.title')}
        right={
          <IconButton label={t('chats.newChat')} onPress={() => router.push('/chats/new')} backgroundColor={colors.primary}>
            <SquarePen size={20} color={colors.black} />
          </IconButton>
        }
      />
      <ConnectionBanner />
      {items.length > 0 ? (
        <View style={styles.search}>
          <SearchField value={query} onChangeText={setQuery} placeholder={t('chats.searchChats')} clearLabel={t('chats.clearSearch')} />
          <View style={styles.filters}>
            {(['all', 'favourites'] as const).map((key) => (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: filter === key }}
                onPress={() => setFilter(key)}
                style={[styles.filter, filter === key ? styles.filterOn : null]}
              >
                <MediumText fontSize={14} color={filter === key ? colors.black : colors.white}>
                  {t(key === 'all' ? 'chats.filterAll' : 'chats.filterFavourites')}
                </MediumText>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      <FlatList
        ref={listRef}
        data={shown}
        // The Hidden chats row sits above the first chat, out of sight until you scroll down past the top.
        ListHeaderComponent={
          hiddenRow || archivedRow || invitationsRow || officialRow ? (
            <>
              {hiddenRow}
              {officialRow}
              {invitationsRow}
              {archivedRow}
            </>
          ) : undefined
        }
        onLayout={(event) => setListHeight(event.nativeEvent.layout.height)}
        onContentSizeChange={() => {
          // Tucked away only on the plain list; found through the search it stays in view.
          if (!hiddenRow || tuckedAway.current || listHeight === 0 || query.trim()) return;
          tuckedAway.current = true;
          listRef.current?.scrollToOffset({ offset: HIDDEN_ROW_HEIGHT, animated: false });
        }}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.messagesArrayID}
        renderItem={renderItem}
        // Fewer off-screen rows kept alive: long histories open and scroll lighter.
        initialNumToRender={14}
        maxToRenderPerBatch={10}
        windowSize={11}
        removeClippedSubviews={Platform.OS === 'android'}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, hiddenRow && listHeight > 0 ? { minHeight: listHeight + HIDDEN_ROW_HEIGHT } : null]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          loaded && filter === 'favourites' && !query.trim() ? (
            <EmptyState icon={<Star size={30} color={colors.gray} />} title={t('chats.noFavourites')} message={t('chats.noFavouritesHint')} />
          ) : loaded && items.length > 0 ? (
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
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
      <ChatActionsSheet
        chat={moreFor}
        onClose={() => setMoreFor(null)}
        state={{
          pinned: moreFor ? pinned.includes(moreFor.messagesArrayID) : false,
          favourite: moreFor ? favourites.includes(moreFor.messagesArrayID) : false,
          archived: moreFor ? archived.includes(moreFor.messagesArrayID) : false,
          blocked: moreFor ? isBlocked(moreFor.peer._id) : false,
        }}
        handlers={{
          onPin: () => moreFor && togglePin(moreFor.messagesArrayID),
          onFavourite: () => moreFor && toggleFavourite(moreFor.messagesArrayID),
          onArchive: () => moreFor && toggleArchive(moreFor),
          onHide: () => moreFor && hideChat(moreFor),
          onBlock: () => {
            if (!moreFor) return;
            const peer = moreFor.peer;
            if (isBlocked(peer._id)) void unblockUser(peer._id).catch((error: unknown) => toast.showError(codeOf(error)));
            else confirmBlock(peer);
          },
          onReport: () =>
            moreFor &&
            setReporting(moreFor.group ? { groupId: moreFor.group._id, name: moreFor.peer.name } : { userId: moreFor.peer._id, name: moreFor.peer.name }),
          onLeave: () => moreFor && confirmLeave(moreFor),
          onDelete: () => moreFor && confirmDelete(moreFor),
          onViewProfile: () => moreFor && router.push({ pathname: '/user/[id]', params: { id: moreFor.peer._id } }),
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hiddenRow: { height: HIDDEN_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  hiddenIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  inviteIcon: { backgroundColor: colors.pureWhite },
  flex1: { flex: 1 },
  deletedTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: colors.border },
  list: { flexGrow: 1, paddingBottom: 24 },
  search: { marginBottom: 8, gap: 10 },
  filters: { flexDirection: 'row', gap: 8 },
  filter: { paddingHorizontal: 16, height: 34, borderRadius: 17, justifyContent: 'center', backgroundColor: colors.card },
  filterOn: { backgroundColor: colors.pureWhite },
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
