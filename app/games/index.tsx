import { type Href } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { ChevronRight, LayoutGrid, LayoutList, Pin, Trophy } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { BoldText, MediumText, RegularText, Screen, ScreenHeader, SearchField } from '@/components/ui';
import { AyoBoardArt } from '@/games/ayo/BoardArt';
import { DanfoCover } from '@/games/danfo/Cover';
import { LudoCover } from '@/games/ludo/Cover';
import { PieceArt } from '@/games/match/Pieces';
import { updateProgress, useGameProgress, type GameProgress } from '@/games/progress';
import { PROVERBS } from '@/games/proverbs';
import { puzzleLevel } from '@/games/puzzle/engine';
import { PatternPicture, patternShapes } from '@/games/puzzle/Pattern';
import { gameColors } from '@/games/theme';
import { CardFace } from '@/games/whot/Cards';
import type { Card } from '@/games/whot/engine';
import { whotLevel } from '@/games/whot/levels';
import { BuilderCover, SayCover } from '@/games/words/Covers';
import { colors, radius } from '@/theme';

const WHOT_FAN: Card[] = [
  { id: 'fan-1', shape: 'triangle', number: 2 },
  { id: 'fan-2', shape: 'star', number: 5 },
  { id: 'fan-3', shape: 'whot', number: 20 },
  { id: 'fan-4', shape: 'circle', number: 1 },
  { id: 'fan-5', shape: 'cross', number: 14 },
];

type HubView = GameProgress['hubView'];

interface GameEntry {
  key: string;
  title: string;
  description: string;
  meta: string | null;
  href: Href;
  /** Draws the game's cover at the given size: a wide banner in the list, a square in the grid. */
  art: (width: number, height: number) => React.ReactNode;
}

function GameCard({ game, view, width, pinned, onTogglePin }: { game: GameEntry; view: HubView; width: number; pinned: boolean; onTogglePin: () => void }) {
  const router = useRouter();
  const { t } = useTranslation();
  const grid = view === 'grid';
  const artHeight = grid ? width * 0.78 : 120;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={game.title}
      onPress={() => router.push(game.href)}
      style={({ pressed }) => [styles.card, { width }, pressed ? styles.pressed : null]}
    >
      <View style={[styles.art, { height: artHeight }]}>{game.art(width, artHeight)}</View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: pinned }}
        accessibilityLabel={t(pinned ? 'games.unpin' : 'games.pin', { game: game.title })}
        hitSlop={8}
        onPress={onTogglePin}
        style={[styles.pin, pinned ? styles.pinOn : null]}
      >
        <Pin size={16} color={pinned ? colors.black : colors.white} fill={pinned ? colors.black : 'transparent'} />
      </Pressable>
      <View style={[styles.cardBody, grid ? styles.cardBodyGrid : null]}>
        <View style={styles.cardText}>
          <BoldText fontSize={grid ? 16 : 19} numberOfLines={1}>
            {game.title}
          </BoldText>
          <RegularText fontSize={grid ? 12 : 13} color={colors.gray} numberOfLines={grid ? 2 : undefined}>
            {game.description}
          </RegularText>
          {game.meta ? (
            <MediumText fontSize={12} color={gameColors.gold} numberOfLines={1}>
              {game.meta}
            </MediumText>
          ) : null}
        </View>
        {grid ? null : <ChevronRight size={22} color={colors.white} />}
      </View>
    </Pressable>
  );
}

function ViewToggle({ view, onChange }: { view: HubView; onChange: (view: HubView) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.toggle}>
      {(['list', 'grid'] as const).map((option) => {
        const Icon = option === 'list' ? LayoutList : LayoutGrid;
        const on = option === view;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t(option === 'list' ? 'games.viewList' : 'games.viewGrid')}
            hitSlop={6}
            onPress={() => onChange(option)}
            style={[styles.toggleButton, on ? styles.toggleOn : null]}
          >
            <Icon size={18} color={on ? gameColors.night : colors.white} />
          </Pressable>
        );
      })}
    </View>
  );
}

const GAP = 14;

export default function GamesScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const progress = useGameProgress();
  const view: HubView = progress?.hubView ?? 'list';
  const listWidth = width - 34;
  const cardWidth = view === 'grid' ? (listWidth - GAP) / 2 : listWidth;
  const puzzleShapes = useMemo(
    () => [1, 2, 3, 4].map((n) => patternShapes(puzzleLevel((progress?.puzzle.unlocked ?? 1) + n - 1, PROVERBS.length))),
    [progress?.puzzle.unlocked],
  );
  const ayo = progress?.ayo;
  const ayoPlayed = ayo ? ayo.wins + ayo.losses + ayo.draws : 0;
  const bankSize = progress ? Object.keys(progress.bank).length : 0;

  const games: GameEntry[] = [
    {
      key: 'ayo',
      title: t('games.ayoTitle'),
      description: t('games.ayoCard'),
      meta: ayoPlayed > 0 && ayo ? t('games.record', { wins: ayo.wins, losses: ayo.losses, draws: ayo.draws }) : null,
      href: '/games/ayo',
      art: (w, h) => <AyoBoardArt width={w} height={h} />,
    },
    {
      key: 'whot',
      title: t('games.whotTitle'),
      description: t('games.whotCard'),
      meta: progress && progress.whot.wins > 0 ? t(`games.whot.level.${whotLevel(progress.whot.unlocked).key}`) : null,
      href: '/games/whot',
      art: (w, h) => {
        const cards = w < 220 ? WHOT_FAN.slice(1, 4) : WHOT_FAN;
        const middle = (cards.length - 1) / 2;
        const cardWidth = Math.min(58, h * 0.48);
        return (
          <View style={[styles.felt, { width: w, height: h }]}>
            {cards.map((card, i) => (
              <View key={card.id} style={[styles.fanCard, { transform: [{ rotate: `${(i - middle) * 10}deg` }, { translateY: Math.abs(i - middle) * 5 }] }]}>
                <CardFace card={card} width={cardWidth} />
              </View>
            ))}
          </View>
        );
      },
    },
    {
      key: 'ludo',
      title: t('games.ludoTitle'),
      description: t('games.ludoCard'),
      meta: progress && progress.ludo.wins + progress.ludo.losses > 0 ? t('games.ludo.record', { wins: progress.ludo.wins, losses: progress.ludo.losses }) : null,
      href: '/games/ludo',
      art: (w, h) => <LudoCover width={w} height={h} />,
    },
    {
      key: 'danfo',
      title: t('games.danfoTitle'),
      description: t('games.danfoCard'),
      meta: progress && progress.danfo.runs > 0 ? t('danfo.best', { score: progress.danfo.best.toLocaleString() }) : null,
      href: '/games/danfo-run',
      art: (w, h) => <DanfoCover width={w} height={h} />,
    },
    {
      key: 'say',
      title: t('games.sayTitle'),
      description: t('games.sayCard'),
      meta: progress && progress.speak.bestStreak > 0 ? t('words.say.streak', { count: progress.speak.streak, best: progress.speak.bestStreak }) : null,
      href: '/games/say',
      art: (w, h) => <SayCover width={w} height={h} />,
    },
    {
      key: 'builder',
      title: t('games.builderTitle'),
      description: t('games.builderCard'),
      meta:
        progress && bankSize > 0
          ? t('words.bank.subtitle', { count: bankSize, mastered: Object.values(progress.bank).filter((entry) => entry.box >= 3).length })
          : null,
      href: '/games/builder',
      art: (w, h) => <BuilderCover width={w} height={h} />,
    },
    {
      key: 'match',
      title: t('games.matchTitle'),
      description: t('games.matchCard'),
      meta: progress && progress.match.unlocked > 1 ? t('games.reached', { level: progress.match.unlocked }) : null,
      href: '/games/match',
      art: (w, h) => {
        const kinds = w < 220 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5];
        const size = Math.min(48, w / (kinds.length + 1), h * 0.5);
        return (
          <View style={[styles.pieces, { width: w, height: h }, w < 220 ? styles.piecesWrap : null]}>
            {kinds.map((kind) => (
              <PieceArt key={kind} kind={kind} special={kind === 0 ? 'star' : 'none'} size={w < 220 ? Math.min(w / 3, h / 3) : size} />
            ))}
          </View>
        );
      },
    },
    {
      key: 'puzzle',
      title: t('games.puzzleTitle'),
      description: t('games.puzzleCard'),
      meta: progress && progress.puzzle.unlocked > 1 ? t('games.reached', { level: progress.puzzle.unlocked }) : null,
      href: '/games/puzzle',
      art: (w, h) => {
        const small = w < 220;
        const shown = small ? puzzleShapes.slice(0, 2) : puzzleShapes;
        const pixels = small ? Math.min(w / 2, h) : w / 4;
        return (
          <View style={[styles.patterns, { width: w, height: h }]}>
            {shown.map((shapes, i) => (
              <PatternPicture key={i} shapes={shapes} pixels={pixels} />
            ))}
          </View>
        );
      },
    },
  ];

  const pinned = progress?.pinned ?? [];
  // Pinned games first, in pin order; the rest keep their usual order.
  const ordered = [...pinned.map((key) => games.find((game) => game.key === key)).filter((game): game is GameEntry => Boolean(game)), ...games.filter((game) => !pinned.includes(game.key))];
  const togglePin = (key: string) =>
    void updateProgress((saved) => ({ ...saved, pinned: saved.pinned.includes(key) ? saved.pinned.filter((item) => item !== key) : [...saved.pinned, key] }));

  const [query, setQuery] = useState('');
  const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();
  const needle = fold(query.trim());
  const shown = needle ? ordered.filter((game) => fold(`${game.title} ${game.description}`).includes(needle)) : ordered;

  const setView = (next: HubView) => {
    if (next !== view) void updateProgress((saved) => ({ ...saved, hubView: next }));
  };

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.title')} subtitle={t('games.hubSubtitle')} right={
          <View style={styles.headerRight}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('scoreboard.title')} hitSlop={6} onPress={() => router.push('/games/scoreboard')} style={styles.trophy}>
              <Trophy size={20} color={gameColors.gold} />
            </Pressable>
            <ViewToggle view={view} onChange={setView} />
          </View>
        } />
      <View style={styles.search}>
        <SearchField value={query} onChangeText={setQuery} placeholder={t('games.search')} clearLabel={t('chats.clearSearch')} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.list, view === 'grid' ? styles.grid : null]} showsVerticalScrollIndicator={false}>
        {shown.length === 0 ? (
          <RegularText fontSize={15} color={colors.gray} center style={styles.noMatch}>
            {t('chats.noMatches')}
          </RegularText>
        ) : null}
        {shown.map((game) => (
          <GameCard key={game.key} game={game} view={view} width={cardWidth} pinned={pinned.includes(game.key)} onTogglePin={() => togglePin(game.key)} />
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: GAP, paddingBottom: 40 },
  search: { marginBottom: 12 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trophy: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: gameColors.panel },
  noMatch: { width: '100%', paddingVertical: 30 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: {
    borderRadius: radius.xl,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.8 },
  art: { overflow: 'hidden' },
  cardBody: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  cardBodyGrid: { padding: 12 },
  cardText: { flex: 1, gap: 4 },
  pieces: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', backgroundColor: gameColors.mat },
  piecesWrap: { flexWrap: 'wrap', alignContent: 'center', paddingHorizontal: 8 },
  patterns: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', backgroundColor: gameColors.mat },
  felt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#14532D' },
  fanCard: { marginHorizontal: -8 },
  pin: { position: 'absolute', top: 10, right: 10, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000000A6' },
  pinOn: { backgroundColor: gameColors.gold },
  toggle: { flexDirection: 'row', backgroundColor: gameColors.panel, borderRadius: radius.pill, padding: 3, borderWidth: 1, borderColor: gameColors.panelEdge },
  toggleButton: { width: 34, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: colors.white },
});
