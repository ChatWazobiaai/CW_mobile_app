import { useFocusEffect, useRouter } from 'expo-router';
import { CalendarClock, Phone, Plus, PhoneIncoming, PhoneMissed, PhoneOutgoing, Video, X } from 'lucide-react-native';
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
import { useCall } from '@/providers/CallProvider';
import { useDialog } from '@/providers/DialogProvider';
import { useSchedule } from '@/providers/ScheduleProvider';
import { useToast } from '@/providers/ToastProvider';
import { toApiError } from '@/services/api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { callsSeenAt, fetchCalls, isMissedCall } from '@/store/slices/callsSlice';
import { saveCallsSeen } from '@/services/snapshot';
import { colors, radius } from '@/theme';
import type { CallRecord, CallType, ScheduledCall } from '@/types/shared';
import { formatDuration, formatListTime, formatScheduleTime } from '@/utils/time';

/** Missed calls stand out in red, like the end-call button. */
const MISSED_RED = '#E5383B';

type Filter = 'all' | 'missed';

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
    const base = filter === 'missed' ? ofKind.filter(isMissed) : ofKind;
    const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();
    const needle = fold(query.trim());
    if (!needle) return base;
    return base.filter((call) => fold(`${call.peer.name} ${call.peer.phoneNumber}`).includes(needle));
  }, [filter, items, kind, query]);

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
            <IconButton label={t('schedule.cancel')} onPress={() => cancelScheduled(item)}>
              <X size={18} color={colors.white} />
            </IconButton>
          </View>
        );
      })}
    </View>
  );

  const renderItem = ({ item }: { item: CallRecord }) => {
    const missed = isMissed(item);
    const Direction = missed ? PhoneMissed : item.direction === 'incoming' ? PhoneIncoming : PhoneOutgoing;
    return (
      <View style={styles.row}>
        <Avatar uri={item.peer.profilePictureUrl} name={item.peer.name} size={50} online={item.peer.online} />
        <View style={styles.text}>
          <BoldText fontSize={16} color={missed ? MISSED_RED : colors.white} numberOfLines={1}>
            {item.peer.name}
          </BoldText>
          <View style={styles.meta}>
            <Direction size={13} color={missed ? MISSED_RED : colors.gray} />
            <RegularText fontSize={13} color={missed ? MISSED_RED : colors.gray} numberOfLines={1} style={styles.metaText}>
              {describe(item)} · {formatListTime(item.startedAt)}
            </RegularText>
          </View>
        </View>
        <IconButton
          label={t(item.type === 'video' ? 'calls.newVideo' : 'calls.newVoice')}
          onPress={() => void startCall(item.peer, item.type)}
          backgroundColor={colors.primaryFaded}
        >
          {item.type === 'video' ? <Video size={18} color={colors.primary} /> : <Phone size={18} color={colors.primary} />}
        </IconButton>
      </View>
    );
  };

  return (
    <Screen>
      <ScreenHeader
        title={t('calls.title')}
        right={
          <IconButton
            label={t('calls.newCall')}
            onPress={() => router.push({ pathname: '/calls/new', params: { type: kind } })}
            backgroundColor={colors.primaryFaded}
          >
            <Plus size={20} color={colors.primary} />
          </IconButton>
        }
      />
      <ConnectionBanner />
      <RegularText fontSize={14} color={colors.gray} style={styles.description}>
        {t('calls.description')}
      </RegularText>

      <View style={styles.actions}>
        <Button
          compact
          variant={kind === 'audio' ? 'primary' : 'outline'}
          title={t('calls.newVoice')}
          icon={<Phone size={18} color={kind === 'audio' ? colors.black : colors.white} />}
          onPress={() => setKind('audio')}
          style={styles.action}
        />
        <Button
          compact
          variant={kind === 'video' ? 'primary' : 'outline'}
          title={t('calls.newVideo')}
          icon={<Video size={18} color={kind === 'video' ? colors.black : colors.white} />}
          onPress={() => setKind('video')}
          style={styles.action}
        />
      </View>
      <Button
        compact
        variant="outline"
        title={t('schedule.title')}
        icon={<CalendarClock size={18} color={colors.white} />}
        onPress={() => router.push('/calls/schedule')}
        style={styles.scheduleButton}
      />

      <View style={styles.tabs}>
        {(['all', 'missed'] as const).map((key) => {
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
        ListHeaderComponent={upcoming}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          loading ? (
            <ShimmerList rows={8} avatar={46} />
          ) : (
            <EmptyState
              icon={<Phone size={30} color={colors.primary} />}
              title={t(filter === 'missed' ? 'calls.emptyMissed' : kind === 'video' ? 'calls.emptyVideo' : 'calls.empty')}
            />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { marginBottom: 10 },
  description: { marginBottom: 14 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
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
