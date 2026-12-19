import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Megaphone, RotateCcw } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg from 'react-native-svg';

import { BoldText, Button, MediumText, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { updateProgress } from '@/games/progress';
import { seeded } from '@/games/random';
import { gameColors } from '@/games/theme';
import { StarsRow } from '@/games/ui';
import { chooseMove, newMemory, remember, type TableMemory } from '@/games/whot/ai';
import { CardBack, CardFace, ShapeGlyph, WHOT_INK } from '@/games/whot/Cards';
import {
  SHAPES,
  announceLastCard,
  applyMove,
  canPlay,
  newGame,
  topCard,
  type Shape,
  type WhotEvent,
  type WhotMove,
  type WhotState,
} from '@/games/whot/engine';
import { whotLevel, whotStars } from '@/games/whot/levels';
import { colors, radius } from '@/theme';

const ME = 0;
const AI_DELAY_MS = 950;

interface Callout {
  player: number;
  text: string;
  key: number;
}

interface Result {
  won: boolean;
  stars: number;
  streak: number;
  byCount: boolean;
}

function useCalloutText() {
  const { t } = useTranslation();
  return useCallback(
    (event: WhotEvent): string | null => {
      switch (event.kind) {
        case 'holdOn':
          return t('games.whot.call.holdOn');
        case 'pickTwo':
          return event.total > 2 ? t('games.whot.call.pickN', { count: event.total }) : t('games.whot.call.pickTwo');
        case 'pickThree':
          return event.total > 3 ? t('games.whot.call.pickN', { count: event.total }) : t('games.whot.call.pickThree');
        case 'suspension':
          return t('games.whot.call.suspension');
        case 'generalMarket':
          return t('games.whot.call.generalMarket');
        case 'whot':
          return t('games.whot.call.iNeed', { shape: t(`games.whot.shape.${event.shape}`) });
        case 'lastCard':
          return t('games.whot.call.lastCard');
        case 'forgotLastCard':
          return t('games.whot.call.forgot');
        case 'checkUp':
          return t('games.whot.call.checkUp');
        case 'draw':
          return event.count > 1 ? t('games.whot.call.picked', { count: event.count }) : t('games.whot.call.market');
        case 'tender':
          return t('games.whot.call.tender');
        default:
          return null;
      }
    },
    [t],
  );
}

export default function WhotTableScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ level: string }>();
  const level = whotLevel(Number(params.level));
  const players = level.opponents.length + 1;
  const calloutText = useCalloutText();

  const [round, setRound] = useState(() => Date.now() % 100000);
  const [game, setGameState] = useState<WhotState>(() => newGame(players, round));
  const gameRef = useRef(game);
  const setGame = useCallback((next: WhotState) => {
    gameRef.current = next;
    setGameState(next);
  }, []);
  /** The round whose result has been saved, so it is saved once. */
  const recorded = useRef<number | null>(null);
  const memory = useRef<TableMemory>(newMemory(players));
  const random = useMemo(() => seeded(round * 13 + 5), [round]);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [choosing, setChoosing] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  /** Known as soon as the game ends; shown a moment later so the last card can land. */
  const [outcome, setOutcome] = useState<Result | null>(null);
  const myTurns = useRef(0);
  const pop = useState(() => new Animated.Value(1))[0];
  const bubble = useState(() => new Animated.Value(0))[0];

  const cardWidth = Math.min(72, (width - 40) / 5.2);

  /** Applies a move, shows its callout and remembers what it revealed. */
  const play = useCallback(
    (move: WhotMove) => {
      const current = gameRef.current;
      if (current.winner !== null) return;
      const next = applyMove(current, move, { autoAnnounce: current.turn !== ME });
      if (next === current) return;
      memory.current = remember(memory.current, current, move);
      if (current.turn === ME) myTurns.current += 1;
      setGame(next);
    },
    [setGame],
  );

  // Callouts and the pile "slap" for each move.
  useEffect(() => {
    if (game.events.length === 0) return;
    if (game.events.some((event) => event.kind === 'play')) {
      pop.setValue(1.18);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 5, tension: 160 }).start();
    }
    const loud = [...game.events].reverse().find((event) => event.kind !== 'play' && calloutText(event));
    if (!loud) return;
    // The computer's trips to the market are worth a word; yours you can see.
    if (loud.kind === 'draw' && loud.player === ME) return;
    setCallout({ player: loud.player, text: calloutText(loud)!, key: Date.now() });
    bubble.setValue(0);
    Animated.sequence([
      Animated.timing(bubble, { toValue: 1, duration: 160, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
      Animated.delay(1100),
      Animated.timing(bubble, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [game, calloutText, pop, bubble]);

  // The computer players take their turns.
  useEffect(() => {
    if (game.winner !== null || game.turn === ME) return undefined;
    const timer = setTimeout(() => play(chooseMove(game, level.number, memory.current, random)), AI_DELAY_MS);
    return () => clearTimeout(timer);
  }, [game, level.number, play, random]);

  // Game over: record it once.
  useEffect(() => {
    if (game.winner === null || recorded.current === round) return;
    recorded.current = round;
    const won = game.winner === ME;
    const opponentCards = game.players.slice(1).map((player) => player.hand.length);
    const stars = won ? whotStars(myTurns.current, opponentCards) : 0;
    const byCount = game.events.some((event) => event.kind === 'tender');
    void updateProgress((current) => {
      const streak = won ? current.whot.streak + 1 : 0;
      setOutcome({ won, stars, streak, byCount });
      return {
        ...current,
        whot: {
          ...current.whot,
          wins: current.whot.wins + (won ? 1 : 0),
          losses: current.whot.losses + (won ? 0 : 1),
          streak,
          bestStreak: Math.max(current.whot.bestStreak, streak),
          unlocked: won ? Math.max(current.whot.unlocked, Math.min(4, level.number + 1)) : current.whot.unlocked,
          stars: { ...current.whot.stars, [level.number]: Math.max(current.whot.stars[level.number] ?? 0, stars) },
        },
      };
    });
  }, [game, level.number, round]);

  useEffect(() => {
    if (!outcome) return undefined;
    const timer = setTimeout(() => setResult(outcome), 900);
    return () => clearTimeout(timer);
  }, [outcome]);

  const restart = () => {
    const seed = Date.now() % 100000;
    setRound(seed);
    setGame(newGame(players, seed));
    memory.current = newMemory(players);
    myTurns.current = 0;
    setResult(null);
    setOutcome(null);
    setCallout(null);
  };

  const myTurn = game.turn === ME && game.winner === null;
  const hand = game.players[ME]!.hand;
  const anyPlayable = myTurn && hand.some((card) => canPlay(game, card));
  const top = topCard(game);
  const needsShape = game.called ?? (top.shape === 'whot' ? null : top.shape);

  const tapCard = (cardId: string) => {
    if (!myTurn) return;
    const card = hand.find((item) => item.id === cardId);
    if (!card || !canPlay(game, card)) return;
    if (card.shape === 'whot') setChoosing(card.id);
    else play({ type: 'play', cardId });
  };

  const callShape = (shape: Shape) => {
    const cardId = choosing;
    setChoosing(null);
    if (cardId) play({ type: 'play', cardId, call: shape });
  };

  const bubbleStyle = { opacity: bubble, transform: [{ scale: bubble.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] };

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t(`games.whot.level.${level.key}`)} subtitle={t('games.whot.levelN', { level: level.number })} />

      {/* Opponents */}
      <View style={styles.opponents}>
        {level.opponents.map((name, index) => {
          const seat = index + 1;
          const count = game.players[seat]!.hand.length;
          const active = game.turn === seat && game.winner === null;
          return (
            <View key={name} style={[styles.opponent, active ? styles.opponentActive : null]}>
              <View style={styles.opponentHead}>
                <View style={styles.avatar}>
                  <BoldText fontSize={15} color={colors.black}>
                    {(name.split(' ').pop() ?? name).charAt(0)}
                  </BoldText>
                </View>
                <View style={styles.flex}>
                  <MediumText fontSize={14} numberOfLines={1}>
                    {name}
                  </MediumText>
                  <RegularText fontSize={12} color={colors.gray}>
                    {t('games.whot.cardsLeft', { count })}
                  </RegularText>
                </View>
              </View>
              <View style={styles.fan}>
                {Array.from({ length: Math.min(count, 8) }, (_, i) => (
                  <View key={i} style={{ marginLeft: i === 0 ? 0 : -18 }}>
                    <CardBack width={26} />
                  </View>
                ))}
              </View>
              {callout && callout.player === seat ? (
                <Animated.View key={callout.key} style={[styles.bubble, bubbleStyle]}>
                  <BoldText fontSize={14} color={colors.black}>
                    {callout.text}
                  </BoldText>
                </Animated.View>
              ) : null}
            </View>
          );
        })}
      </View>

      {/* Table */}
      <View style={styles.table}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={game.pending ? t('games.whot.pickN', { count: game.pending.count }) : t('games.whot.goMarket')}
          disabled={!myTurn}
          onPress={() => play({ type: 'draw' })}
          style={({ pressed }) => [styles.market, myTurn && !anyPlayable ? styles.glow : null, pressed ? styles.pressed : null]}
        >
          <CardBack width={cardWidth * 1.15} />
          <MediumText fontSize={12} color={colors.grayLight}>
            {t('games.whot.market', { count: game.market.length })}
          </MediumText>
        </Pressable>
        <View style={styles.pileWrap}>
          <Animated.View style={{ transform: [{ scale: pop }] }}>
            <CardFace card={top} width={cardWidth * 1.3} called={game.called} />
          </Animated.View>
          {needsShape ? (
            <View style={styles.need}>
              <Svg width={18} height={18}>
                <ShapeGlyph shape={needsShape} x={9} y={9} s={14} color={WHOT_INK} />
              </Svg>
              <MediumText fontSize={12} color={colors.black}>
                {game.called ? t('games.whot.called', { shape: t(`games.whot.shape.${game.called}`) }) : t('games.whot.numberOrShape', { number: top.number })}
              </MediumText>
            </View>
          ) : null}
        </View>
      </View>

      {/* Status */}
      <View style={styles.status}>
        {game.pending && myTurn ? (
          <MediumText fontSize={15} color={gameColors.gold} style={styles.center}>
            {anyPlayable
              ? t('games.whot.defend', { count: game.pending.count, number: game.pending.number })
              : t('games.whot.mustPick', { count: game.pending.count })}
          </MediumText>
        ) : (
          <MediumText fontSize={15} color={myTurn ? colors.white : colors.gray} style={styles.center}>
            {game.winner !== null
              ? ''
              : myTurn
                ? anyPlayable
                  ? t('games.whot.yourTurn')
                  : t('games.whot.noCard')
                : t('games.whot.thinking', { name: level.opponents[game.turn - 1] })}
          </MediumText>
        )}
        {callout && callout.player === ME ? (
          <Animated.View key={callout.key} style={[styles.bubble, styles.myBubble, bubbleStyle]}>
            <BoldText fontSize={14} color={colors.black}>
              {callout.text}
            </BoldText>
          </Animated.View>
        ) : null}
      </View>

      {/* My hand */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hand} style={styles.handScroll}>
        {hand.map((card) => {
          const ok = myTurn && canPlay(game, card);
          return (
            <Pressable
              key={card.id}
              accessibilityRole="button"
              accessibilityLabel={card.shape === 'whot' ? 'Whot 20' : `${t(`games.whot.shape.${card.shape}`)} ${card.number}`}
              accessibilityState={{ disabled: !ok }}
              onPress={() => tapCard(card.id)}
              style={[styles.handCard, ok ? styles.playable : myTurn ? styles.dim : null]}
            >
              <CardFace card={card} width={cardWidth} />
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.actions}>
        {myTurn && hand.length === 2 && !game.players[ME]!.announced ? (
          <Button
            compact
            title={t('games.whot.call.lastCard')}
            variant="primary"
            icon={<Megaphone size={16} color={colors.black} />}
            onPress={() => setGame(announceLastCard(gameRef.current, ME))}
            style={styles.flex}
          />
        ) : null}
        {myTurn && hand.length === 2 && game.players[ME]!.announced ? (
          <MediumText fontSize={13} color={gameColors.gold} style={[styles.flex, styles.center]}>
            {t('games.whot.announced')}
          </MediumText>
        ) : null}
        <Button
          compact
          title={game.pending ? t('games.whot.pickN', { count: game.pending.count }) : t('games.whot.goMarket')}
          variant={myTurn && !anyPlayable ? 'light' : 'outline'}
          disabled={!myTurn}
          onPress={() => play({ type: 'draw' })}
          style={styles.flex}
        />
      </View>

      {/* Whot 20: call a shape */}
      <Sheet visible={choosing !== null} onClose={() => setChoosing(null)} closeLabel={t('common.close')}>
        <BoldText fontSize={20}>{t('games.whot.chooseShape')}</BoldText>
        <RegularText fontSize={14} color={colors.gray}>
          {t('games.whot.chooseShapeHint')}
        </RegularText>
        <View style={styles.shapes}>
          {SHAPES.map((shape) => {
            const held = hand.filter((card) => card.shape === shape).length;
            return (
              <Pressable
                key={shape}
                accessibilityRole="button"
                accessibilityLabel={t(`games.whot.shape.${shape}`)}
                onPress={() => callShape(shape)}
                style={({ pressed }) => [styles.shape, pressed ? styles.pressed : null]}
              >
                <Svg width={40} height={40}>
                  <ShapeGlyph shape={shape} x={20} y={20} s={34} />
                </Svg>
                <MediumText fontSize={12} color={colors.black}>
                  {t(`games.whot.shape.${shape}`)}
                </MediumText>
                <RegularText fontSize={11} color="#00000088">
                  {t('games.whot.youHold', { count: held })}
                </RegularText>
              </Pressable>
            );
          })}
        </View>
      </Sheet>

      {/* Result */}
      <Sheet visible={result !== null} closeLabel={t('common.close')}>
        {result ? (
          <>
            <BoldText fontSize={26} style={styles.center}>
              {result.won ? t('games.whot.call.checkUp') : t('games.whot.lost')}
            </BoldText>
            <RegularText fontSize={15} color={colors.grayLight} style={styles.center}>
              {result.byCount
                ? result.won
                  ? t('games.whot.wonByCount')
                  : t('games.whot.lostByCount')
                : result.won
                  ? t('games.whot.wonText')
                  : t('games.whot.lostText', { name: level.opponents[(game.winner ?? 1) - 1] ?? '' })}
            </RegularText>
            {result.won ? (
              <View style={styles.resultStars}>
                <StarsRow stars={result.stars} size={34} gap={10} />
              </View>
            ) : null}
            {result.streak > 1 ? (
              <MediumText fontSize={14} color={gameColors.gold} style={styles.center}>
                {t('games.whot.streakNow', { count: result.streak })}
              </MediumText>
            ) : null}
            {result.won && level.number < 4 ? (
              <Button
                title={t('games.whot.nextLevel')}
                variant="primary"
                onPress={() => {
                  setResult(null);
                  setOutcome(null);
                  router.replace({ pathname: '/games/whot/[level]', params: { level: String(level.number + 1) } });
                }}
              />
            ) : null}
            <Button title={t('games.whot.playAgain')} icon={<RotateCcw size={18} color={colors.black} />} onPress={restart} />
            <Button title={t('games.whot.allLevels')} variant="outline" onPress={() => router.back()} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.75 },
  opponents: { flexDirection: 'row', gap: 10, marginTop: 4 },
  opponent: {
    flex: 1,
    padding: 10,
    gap: 8,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  opponentActive: { borderColor: gameColors.gold },
  opponentHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: gameColors.gold, alignItems: 'center', justifyContent: 'center' },
  fan: { flexDirection: 'row', height: 38 },
  bubble: {
    position: 'absolute',
    bottom: -18,
    alignSelf: 'center',
    backgroundColor: gameColors.gold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    zIndex: 5,
  },
  myBubble: { position: 'absolute', top: -14, bottom: undefined },
  table: {
    flex: 1,
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    borderRadius: radius.xl,
    backgroundColor: '#14532D',
    borderWidth: 6,
    borderColor: gameColors.woodDark,
  },
  market: { alignItems: 'center', gap: 6, padding: 6, borderRadius: radius.md },
  glow: { backgroundColor: '#FFFFFF22' },
  pileWrap: { alignItems: 'center', gap: 8 },
  need: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FBF3E4',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  status: { minHeight: 44, justifyContent: 'center', paddingTop: 10 },
  handScroll: { flexGrow: 0 },
  hand: { paddingVertical: 14, paddingHorizontal: 2, gap: 8 },
  handCard: { borderRadius: 8 },
  playable: { transform: [{ translateY: -10 }] },
  dim: { opacity: 0.45 },
  actions: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingBottom: 8 },
  shapes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  shape: {
    width: '30%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: radius.lg,
    backgroundColor: '#FBF3E4',
  },
  resultStars: { alignItems: 'center', paddingVertical: 6 },
});
