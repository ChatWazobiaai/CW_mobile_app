import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { SwipeRow } from '@/components/chat/SwipeRow';
import { CalendarClock, Phone, Pin, PinOff, Plus, Share2, Star, StarOff, Trash2, PhoneIncoming, PhoneMissed, PhoneOutgoing, Video, X } from 'lucide-react-native';
import { scheduledInviteUrl } from '@/utils/inviteLinks';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, Share, StyleSheet, View, Platform } from 'react-native';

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
import { useCall } from '@/providers/CallProvider';
import { useDialog } from '@/providers/DialogProvider';
import { useSchedule } from '@/providers/ScheduleProvider';
import { useToast } from '@/providers/ToastProvider';
import { api, toApiError } from '@/services/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { callsRemoved, callsSeenAt, fetchCalls, isMissedCall } from '@/store/slices/callsSlice';
import { updateProfile } from '@/store/slices/userSlice';
import { useBlocked } from '@/hooks/useModeration';
import { saveCallsSeen } from '@/services/snapshot';
import { colors, radius } from '@/theme';
import type { CallRecord, CallType, ScheduledCall } from '@/types/shared';
import { formatDuration, formatListTime, formatScheduleTime } from '@/utils/time';

/** Missed calls stand out in red, like the end-call button. */
const MISSED_RED = '#E5383B';

type Filter = 'all' | 'missed' | 'favourites';
const NONE: string[] = [];
/** Past the Schedule button, its icon shows in the header. */
const SCROLLED_AT = 120;
/** Same limit the server keeps. */
const MAX_PINNED = 5;

const isMissed = isMissedCall;

export default function CallsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { startCall } = useCall();
  const scheduled = useSchedule();
  const dialog = useDialog();
  const toast = useToast();
  const { items, loading } = useAppSelector((state) => state.calls);
  const [filter, setFilter] = useState<Filter>('all');
  const [scrolled, setScrolled] = useState(false);
  const { isBlocked } = useBlocked();
  // One swiped-open row at a time.
  const [openRow, setOpenRow] = useState<{ id: string; side: 'left' | 'right' } | null>(null);
  const pinnedPeers = useAppSelector((state) => state.user.user?.pinnedCallPeers ?? NONE);
  const favouritePeers = useAppSelector((state) => state.user.user?.favouriteCallPeers ?? NONE);
  // The Voice call / Video call toggle picks which kind of call log is listed.
  const [kind, setKind] = useState<CallType>('audio');
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([dispatch(fetchCalls()), scheduled.refresh()]);
    setRefreshing(false);
  };

  const userId = useAppSelector((state) => state.user.user?._id ?? null);
  // Opening the calls screen counts as seeing every missed call so far.
  useFocusEffect(
    useCallback(() => {
      void dispatch(fetchCalls());
      const markSeen = () => {
        const now = new Date().toISOString();
        dispatch(callsSeenAt(now));
        if (userId) void saveCallsSeen(userId, now);
      };
      markSeen();
      // Also on leaving, so calls missed while the screen was open don't count afterwards.
      return markSeen;
    }, [dispatch, userId]),
  );

  const data = useMemo(() => {
    const ofKind = items.filter((call) => call.type === kind);
    const base =
      filter === 'missed' ? ofKind.filter(isMissed) : filter === 'favourites' ? ofKind.filter((call) => favouritePeers.includes(call.peer._id)) : ofKind;
    const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();
    const needle = fold(query.trim());
    const matching = needle ? base.filter((call) => fold(`${call.peer.name} ${call.peer.phoneNumber}`).includes(needle)) : base;
    // Calls with pinned people come first, in pin order; the rest stay newest first.
    const rank = (call: CallRecord) => {
      const index = pinnedPeers.indexOf(call.peer._id);
      return index === -1 ? Number.MAX_SAFE_INTEGER : index;
    };
    return [...matching].sort((a, b) => rank(a) - rank(b));
  }, [favouritePeers, filter, items, kind, pinnedPeers, query]);

  const saveLists = (changes: { pinnedCallPeers?: string[]; favouriteCallPeers?: string[] }) => {
    void dispatch(updateProfile(changes)).then((result) => {
      if (updateProfile.rejected.match(result)) toast.showError(result.payload);
    });
  };
  const togglePin = (peerId: string) => {
    if (pinnedPeers.includes(peerId)) saveLists({ pinnedCallPeers: pinnedPeers.filter((id) => id !== peerId) });
    else if (pinnedPeers.length >= MAX_PINNED) toast.show(t('chats.pinLimit', { count: MAX_PINNED }), 'info');
    else saveLists({ pinnedCallPeers: [peerId, ...pinnedPeers] });
  };
  const toggleFavourite = (peerId: string) =>
    saveLists({
      favouriteCallPeers: favouritePeers.includes(peerId) ? favouritePeers.filter((id) => id !== peerId) : [peerId, ...favouritePeers],
    });

  const describe = (call: CallRecord): string => {
    if (isMissed(call)) return t('calls.missedCall');
    if (call.status === 'active' || (call.status === 'ended' && call.durationSeconds > 0)) {
      return `${t(call.direction === 'incoming' ? 'calls.incoming' : 'calls.outgoing')} · ${formatDuration(call.durationSeconds * 1000)}`;
    }
    if (call.status === 'busy') return t('calls.busy');
    if (call.status === 'rejected') return t('calls.rejected');
    if (call.status === 'cancelled') return t('calls.cancelled');
    if (call.status === 'missed') return t('calls.noAnswer');
    return t(call.direction === 'incoming' ? 'calls.incoming' : 'calls.outgoing');
  };

  const cancelScheduled = (item: ScheduledCall) =>
    dialog.confirm({
      title: t('schedule.cancelTitle'),
      message: `${item.peer?.name || item.contactName} · ${formatScheduleTime(item.at)}`,
      confirmLabel: t('schedule.cancel'),
      onConfirm: () => {
        scheduled.cancel(item._id).catch((error: unknown) => toast.show(toApiError(error).message, 'error'));
      },
    });

  // A link anyone can open to add this call to their own calls (the first person to accept gets it).
  const shareScheduled = async (item: ScheduledCall) => {
    try {
      const url = scheduledInviteUrl(await api.scheduledInviteCode(item._id));
      await Share.share({ message: t('callInvite.shareMessage', { time: formatScheduleTime(item.at), url }), url });
    } catch (error) {
      toast.show(toApiError(error).message, 'error');
    }
  };

  const upcoming = (
    <View style={styles.upcoming}>
      {scheduled.items.length > 0 ? (
        <MediumText fontSize={13} color={colors.gray}>
          {t('schedule.upcoming').toUpperCase()}
        </MediumText>
      ) : null}
      {scheduled.items.map((item) => {
        const name = item.peer?.name || item.contactName;
        return (
          <View key={item._id} style={styles.scheduled}>
            <View style={styles.scheduledIcon}>
              <CalendarClock size={20} color={colors.white} />
            </View>
            <View style={styles.text}>
              <BoldText fontSize={15} numberOfLines={1}>
                {name}
              </BoldText>
              <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
                {formatScheduleTime(item.at)} · {t(item.type === 'video' ? 'calls.newVideo' : 'calls.newVoice')}
                {item.mine ? '' : ` · ${t('schedule.invitedYou')}`}
              </RegularText>
            </View>
            {item.peer ? (
              <IconButton
                label={t(item.type === 'video' ? 'calls.newVideo' : 'calls.newVoice')}
                onPress={() => scheduled.join(item)}
                backgroundColor={colors.primaryFaded}
              >
                {item.type === 'video' ? <Video size={18} color={colors.primary} /> : <Phone size={18} color={colors.primary} />}
              </IconButton>
            ) : null}
            {item.mine ? (
              <IconButton label={t('callInvite.share')} onPress={() => void shareScheduled(item)}>
                <Share2 size={18} color={colors.white} />
              </IconButton>
            ) : null}
            <IconButton label={t('schedule.cancel')} onPress={() => cancelScheduled(item)}>
              <X size={18} color={colors.white} />
            </IconButton>
          </View>
        );
      })}
    </View>
  );

  const removeCalls = (ids: string[]) => {
    // Gone from the list at once; the server copy follows.
    dispatch(callsRemoved(ids));
    void api.deleteCalls(ids).catch((error: unknown) => {
      toast.show(toApiError(error).message, 'error');
      void dispatch(fetchCalls());
    });
  };
  const renderItem = ({ item }: { item: CallRecord }) => {
    const missed = isMissed(item);
    const Direction = missed ? PhoneMissed : item.direction === 'incoming' ? PhoneIncoming : PhoneOutgoing;
    const isPinned = pinnedPeers.includes(item.peer._id);
    const isFavourite = favouritePeers.includes(item.peer._id);
    return (
      <SwipeRow
        left={[
          { key: 'pin', label: t(isPinned ? 'chats.unpin' : 'chats.pin'), icon: isPinned ? PinOff : Pin, onPress: () => togglePin(item.peer._id) },
          {
            key: 'fav',
            label: t(isFavourite ? 'chats.unfavourite' : 'chats.favourite'),
            icon: isFavourite ? StarOff : Star,
            onPress: () => toggleFavourite(item.peer._id),
          },
        ]}
        right={[{ key: 'delete', label: t('calls.deleteCall'), icon: Trash2, tone: 'danger', onPress: () => removeCalls([item.callId]) }]}
        open={openRow?.id === item._id ? openRow.side : null}
        onOpenChange={(side) => setOpenRow(side ? { id: item._id, side } : null)}
      >
      <View style={styles.row}>
        <Avatar userId={item.peer._id} uri={item.peer.profilePictureUrl} name={item.peer.name} size={50} online={item.peer.online} />
        <View style={styles.text}>
          <BoldText fontSize={16} color={item.peer.deleted ? colors.gray : missed ? MISSED_RED : colors.white} numberOfLines={1}>
            {item.peer.name}
            {item.peer.deleted ? ` · ${t('chat.accountDeleted')}` : ''}
          </BoldText>
          <View style={styles.meta}>
            <Direction size={13} color={missed ? MISSED_RED : colors.gray} />
            <RegularText fontSize={13} color={missed ? MISSED_RED : colors.gray} numberOfLines={1} style={styles.metaText}>
              {describe(item)} · {formatListTime(item.startedAt)}
            </RegularText>
            {isFavourite ? <Star size={13} color={colors.gray} accessibilityLabel={t('chats.favourite')} /> : null}
            {isPinned ? <Pin size={13} color={colors.gray} accessibilityLabel={t('chats.pinned')} /> : null}
          </View>
        </View>
        <IconButton
          label={t(item.type === 'video' ? 'calls.newVideo' : 'calls.newVoice')}
          onPress={() => void startCall(item.peer, item.type)}
          disabled={item.peer.deleted || isBlocked(item.peer._id)}
          backgroundColor={colors.primaryFaded}
        >
          {item.type === 'video' ? <Video size={18} color={colors.primary} /> : <Phone size={18} color={colors.primary} />}
        </IconButton>
      </View>
      </SwipeRow>
    );
  };

  const kindToggle = (
    <View style={styles.kindToggle} accessibilityRole="tablist">
      {(
        [
          { key: 'audio', Icon: Phone, label: t('calls.newVoice') },
          { key: 'video', Icon: Video, label: t('calls.newVideo') },
        ] as const
      ).map(({ key, Icon, label }) => {
        const active = kind === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => setKind(key)}
            style={[styles.kindOption, active ? styles.tabActive : null]}
          >
            <Icon size={15} color={active ? colors.black : colors.white} />
            <MediumText fontSize={13} color={active ? colors.black : colors.white}>
              {label}
            </MediumText>
          </Pressable>
        );
      })}
    </View>
  );

  // Everything above the call list scrolls with it.
  const header = (
    <View>
      <RegularText fontSize={14} color={colors.gray} style={styles.description}>
        {t('calls.description')}
      </RegularText>
      {kindToggle}
      <Button
        compact
        variant="outline"
        title={t('schedule.title')}
        icon={<CalendarClock size={18} color={colors.white} />}
        onPress={() => router.push('/calls/schedule')}
        style={styles.scheduleButton}
      />

      <View style={styles.tabs}>
        {(['all', 'missed', 'favourites'] as const).map((key) => {
          const active = filter === key;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setFilter(key)}
              style={[styles.tab, active ? styles.tabActive : null]}
            >
              <MediumText fontSize={14} color={active ? colors.black : colors.white}>
                {t(`calls.${key}`)}
              </MediumText>
            </Pressable>
          );
        })}
      </View>

      {items.length > 0 ? (
        <View style={styles.search}>
          <SearchField value={query} onChangeText={setQuery} placeholder={t('calls.searchCalls')} clearLabel={t('chats.clearSearch')} />
        </View>
      ) : null}
      {upcoming}
    </View>
  );

  return (
    <Screen>
      <ScreenHeader
        title={t('calls.title')}
        right={
          <View style={styles.headerIcons}>
            {/* Once the Schedule button scrolls away, it waits up here. */}
            {scrolled ? (
              <IconButton label={t('schedule.title')} onPress={() => router.push('/calls/schedule')} backgroundColor={colors.primaryFaded}>
                <CalendarClock size={19} color={colors.primary} />
              </IconButton>
            ) : null}
            <IconButton
              label={t('calls.newCall')}
              onPress={() => router.push({ pathname: '/calls/new', params: { type: kind } })}
              backgroundColor={colors.primaryFaded}
            >
              <Plus size={20} color={colors.primary} />
            </IconButton>
          </View>
        }
      />
      <ConnectionBanner />

      <FlatList
        data={data}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item._id}
        renderItem={renderItem}
        // Fewer off-screen rows kept alive: long histories open and scroll lighter.
        initialNumToRender={14}
        maxToRenderPerBatch={10}
        windowSize={11}
        removeClippedSubviews={Platform.OS === 'android'}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        onScroll={(event) => {
          const past = event.nativeEvent.contentOffset.y > SCROLLED_AT;
          if (past !== scrolled) setScrolled(past);
        }}
        scrollEventThrottle={32}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          loading ? (
            <ShimmerList rows={8} avatar={46} />
          ) : (
            filter === 'favourites' && !query.trim() ? (
              <EmptyState icon={<Star size={30} color={colors.gray} />} title={t('calls.noFavourites')} message={t('calls.noFavouritesHint')} />
            ) : (
              <EmptyState
                icon={<Phone size={30} color={colors.primary} />}
                title={t(filter === 'missed' ? 'calls.emptyMissed' : kind === 'video' ? 'calls.emptyVideo' : 'calls.empty')}
              />
            )
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { marginBottom: 10 },
  description: { marginBottom: 14 },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kindToggle: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    padding: 4,
  },
  kindOption: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill },
  scheduleButton: { marginTop: 10 },
  upcoming: { gap: 8, marginBottom: 4 },
  scheduled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  scheduledIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  tabs: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    padding: 4,
    marginTop: 18,
    marginBottom: 6,
  },
  tab: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: radius.pill },
  tabActive: { backgroundColor: colors.primary },
  list: { flexGrow: 1, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  text: { flex: 1, gap: 3 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { flexShrink: 1 },
});
