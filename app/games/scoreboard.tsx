import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Crown, Gamepad2, RefreshCw, Trophy } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Avatar, BoldText, Button, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { syncScores } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { api } from '@/services/api';
import { useAppSelector } from '@/store/hooks';
import { colors, radius } from '@/theme';
import type { LeaderboardEntry } from '@/types/shared';

const BOARDS = ['overall', 'danfo', 'ayoOnline', 'ayo', 'whot', 'ludo', 'match', 'puzzle', 'speak', 'builder'] as const;
type Board = (typeof BOARDS)[number];
type Scope = 'everyone' | 'contacts';

const MEDALS = ['#F5C542', '#C0C7D1', '#D08A4E'] as const;
/** Podium heights for 1st, 2nd and 3rd. */
const STEPS = [86, 62, 46] as const;
const MAX_WIDTH = 560;

/** Grey placeholder rows that gently pulse while the board loads. */
function Skeleton() {
  const pulse = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View style={[styles.skeleton, { opacity: pulse }]}>
      <View style={styles.skeletonPodium}>
        {[0, 1, 2].map((index) => (
          <View key={index} style={[styles.skeletonStep, { height: 70 + STEPS[[1, 0, 2][index]!]! }]} />
        ))}
      </View>
      {[0, 1, 2, 3, 4].map((index) => (
        <View key={index} style={styles.skeletonRow} />
      ))}
    </Animated.View>
  );
}

/** Rankings of real players, overall and per game, among everyone or only the player's contacts. */
export default function ScoreboardScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const myId = useAppSelector((state) => state.user.user?._id ?? '');
  const [board, setBoard] = useState<Board>('overall');
  const [scope, setScope] = useState<Scope>('everyone');
  const [data, setData] = useState<{ entries: LeaderboardEntry[]; me: LeaderboardEntry | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      // Send this device's latest scores first so the player sees themself up to date.
      await syncScores();
      setData(await api.getLeaderboard(board, scope));
    } catch {
      setFailed(true);
    }
  }, [board, scope]);

  useFocusEffect(
    useCallback(() => {
      setData(null);
      void load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const unit = (score: number) => t(`scoreboard.unit.${board}`, { count: score, score: score.toLocaleString() });
  const open = (entry: LeaderboardEntry) => {
    if (entry.userId !== myId) router.push({ pathname: '/user/[id]', params: { id: entry.userId } });
  };

  const contentWidth = Math.min(width - 32, MAX_WIDTH);
  const entries = data?.entries ?? [];
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);
  const me = data?.me ?? null;
  const meOutside = me && !entries.some((entry) => entry.userId === me.userId) ? me : null;

  const row = (entry: LeaderboardEntry, pinned = false) => {
    const mine = entry.userId === myId;
    return (
      <Pressable
        key={entry.userId}
        accessibilityRole="button"
        accessibilityLabel={`${entry.rank}. ${entry.name}, ${unit(entry.score)}`}
        disabled={mine}
        onPress={() => open(entry)}
        style={({ pressed }) => [styles.row, mine ? styles.rowMine : null, pinned ? styles.rowPinned : null, { opacity: pressed ? 0.75 : 1 }]}
      >
        <View style={[styles.rankBadge, mine ? styles.rankBadgeMine : null]}>
          <BoldText fontSize={13} color={mine ? colors.black : colors.white}>
            {entry.rank}
          </BoldText>
        </View>
        <Avatar uri={entry.profilePictureUrl} name={entry.name} size={40} />
        <View style={styles.flex}>
          <MediumText fontSize={15} numberOfLines={1}>
            {entry.name}
          </MediumText>
          {mine ? (
            <View style={styles.youChip}>
              <MediumText fontSize={11} color={colors.black}>
                {t('common.you')}
              </MediumText>
            </View>
          ) : null}
        </View>
        <BoldText fontSize={15} color={mine ? gameColors.gold : colors.white}>
          {unit(entry.score)}
        </BoldText>
      </Pressable>
    );
  };

  const podiumSlot = (entry: LeaderboardEntry | undefined, place: 0 | 1 | 2) => {
    const medal = MEDALS[place];
    const size = place === 0 ? 76 : 60;
    const slot = (contentWidth - 16) / 3;
    if (!entry) return <View key={place} style={{ width: slot }} />;
    const mine = entry.userId === myId;
    return (
      <Pressable
        key={entry.userId}
        accessibilityRole="button"
        accessibilityLabel={`${t(`scoreboard.place${place + 1}`)}: ${entry.name}, ${unit(entry.score)}`}
        disabled={mine}
        onPress={() => open(entry)}
        style={[styles.slot, { width: slot }]}
      >
        {place === 0 ? <Crown size={26} color={medal} fill={medal} /> : <View style={styles.crownSpace} />}
        <View style={[styles.ring, { borderColor: medal, borderRadius: (size + 8) / 2 }]}>
          <Avatar uri={entry.profilePictureUrl} name={entry.name} size={size} />
        </View>
        <MediumText fontSize={14} center numberOfLines={1} style={styles.slotName}>
          {mine ? t('common.you') : entry.name}
        </MediumText>
        <BoldText fontSize={place === 0 ? 17 : 15} color={medal} center numberOfLines={1}>
          {unit(entry.score)}
        </BoldText>
        <View style={[styles.step, { height: STEPS[place], backgroundColor: medal }]}>
          <BoldText fontSize={place === 0 ? 30 : 24} color={colors.black}>
            {place + 1}
          </BoldText>
        </View>
      </Pressable>
    );
  };

  const summary = (
    <View style={styles.summary}>
      <View style={styles.summaryIcon}>
        <Trophy size={20} color={colors.black} />
      </View>
      <View style={styles.flex}>
        <MediumText fontSize={13} color={colors.gray}>
          {t('scoreboard.yourRank')}
        </MediumText>
        <BoldText fontSize={18}>{me ? t('scoreboard.rankOf', { rank: me.rank }) : t('scoreboard.unranked')}</BoldText>
      </View>
      {me ? (
        <BoldText fontSize={18} color={gameColors.gold}>
          {unit(me.score)}
        </BoldText>
      ) : null}
    </View>
  );

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('scoreboard.title')} subtitle={t('scoreboard.subtitle')} />

      <View style={[styles.column, { width: contentWidth }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsBar} contentContainerStyle={styles.chips}>
          {BOARDS.map((key) => {
            const on = key === board;
            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setBoard(key)}
                style={({ pressed }) => [styles.chip, on ? styles.chipOn : null, { opacity: pressed ? 0.8 : 1 }]}
              >
                <MediumText fontSize={13} color={on ? colors.black : colors.white}>
                  {t(`scoreboard.game.${key}`)}
                </MediumText>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.scopes}>
          {(['everyone', 'contacts'] as const).map((key) => {
            const on = key === scope;
            return (
              <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setScope(key)} style={[styles.scope, on ? styles.scopeOn : null]}>
                <MediumText fontSize={14} color={on ? colors.black : colors.gray}>
                  {t(`scoreboard.scope.${key}`)}
                </MediumText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {data === null ? (
        failed ? (
          <View style={styles.center}>
            <RegularText fontSize={15} color={colors.gray} center>
              {t('scoreboard.failed')}
            </RegularText>
            <Button title={t('common.retry')} variant="light" compact icon={<RefreshCw size={16} color={colors.black} />} onPress={() => void load()} />
          </View>
        ) : (
          <View style={[styles.column, { width: contentWidth }]}>
            <Skeleton />
          </View>
        )
      ) : entries.length === 0 ? (
        <View style={styles.center}>
          <View style={styles.emptyIcon}>
            <Trophy size={34} color={gameColors.gold} />
          </View>
          <BoldText fontSize={20} center>
            {t('scoreboard.emptyTitle')}
          </BoldText>
          <RegularText fontSize={14} color={colors.gray} center style={styles.emptyText}>
            {t(`scoreboard.emptyHint.${scope}`)}
          </RegularText>
          <Button title={t('scoreboard.playNow')} variant="primary" compact icon={<Gamepad2 size={16} color={colors.black} />} onPress={() => router.replace('/games')} />
        </View>
      ) : (
        <>
          <FlatList
            data={rest}
            keyExtractor={(entry) => entry.userId}
            renderItem={({ item }) => row(item)}
            style={styles.flex}
            contentContainerStyle={[styles.list, { width: contentWidth }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.white} />}
            ListHeaderComponent={
              <View style={styles.header}>
                {summary}
                <View style={styles.podium}>{[podiumSlot(podium[1], 1), podiumSlot(podium[0], 0), podiumSlot(podium[2], 2)]}</View>
                {rest.length > 0 ? (
                  <MediumText fontSize={13} color={colors.gray} style={styles.restLabel}>
                    {t('scoreboard.everyoneElse')}
                  </MediumText>
                ) : null}
              </View>
            }
          />
          {meOutside ? <View style={[styles.meBar, { width: contentWidth }]}>{row(meOutside, true)}</View> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  column: { alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 24 },
  chipsBar: { flexGrow: 0, marginBottom: 12 },
  chips: { gap: 8, paddingRight: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: gameColors.panel },
  chipOn: { backgroundColor: gameColors.gold },
  scopes: { flexDirection: 'row', backgroundColor: gameColors.panel, borderRadius: radius.pill, padding: 4, marginBottom: 14 },
  scope: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radius.pill },
  scopeOn: { backgroundColor: colors.white },
  list: { alignSelf: 'center', gap: 8, paddingBottom: 40 },
  header: { gap: 18, marginBottom: 4 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: gameColors.panel },
  summaryIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: gameColors.gold, alignItems: 'center', justifyContent: 'center' },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  slot: { alignItems: 'center', gap: 4 },
  crownSpace: { height: 26 },
  ring: { borderWidth: 3, padding: 2 },
  slotName: { marginTop: 4, alignSelf: 'stretch' },
  step: { alignSelf: 'stretch', marginTop: 6, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  restLabel: { marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.lg, backgroundColor: gameColors.panel },
  rowMine: { borderWidth: 1.5, borderColor: gameColors.gold },
  rowPinned: { backgroundColor: gameColors.mat },
  rankBadge: { minWidth: 30, height: 30, paddingHorizontal: 6, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF14' },
  rankBadgeMine: { backgroundColor: gameColors.gold },
  youChip: { alignSelf: 'flex-start', marginTop: 3, paddingHorizontal: 7, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: gameColors.gold },
  meBar: { alignSelf: 'center', paddingVertical: 10 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: gameColors.panel },
  emptyText: { maxWidth: 320 },
  skeleton: { gap: 8 },
  skeletonPodium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 10 },
  skeletonStep: { flex: 1, borderRadius: radius.lg, backgroundColor: gameColors.panel },
  skeletonRow: { height: 60, borderRadius: radius.lg, backgroundColor: gameColors.panel },
});
