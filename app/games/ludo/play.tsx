import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Bot, House, RotateCcw } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { Board3D, LUDO_COLORS, Pawn, type Burst, type MovingToken } from '@/games/ludo/Board3D';
import { Dice3D } from '@/games/ludo/Dice3D';
import {
  HOME,
  YARD,
  applyLudoMove,
  cellOf,
  chooseLudoMove,
  legalMoves,
  newLudo,
  passIfStuck,
  pathOf,
  roll,
  type LudoColor,
  type LudoMove,
  type LudoState,
} from '@/games/ludo/engine';
import { updateProgress, useGameProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { colors, radius } from '@/theme';

type Mode = 'duel' | 'four' | 'local';
const HOP_MS = 150;
const AI_PAUSE_MS = 650;

function seatsFor(mode: Mode, humans: number): { color: LudoColor; human: boolean }[] {
  if (mode === 'duel') {
    return [
      { color: 'red', human: true },
      { color: 'yellow', human: false },
    ];
  }
  if (mode === 'four') {
    return (['red', 'green', 'yellow', 'blue'] as LudoColor[]).map((color, i) => ({ color, human: i === 0 }));
  }
  const colorsFor: Record<number, LudoColor[]> = { 2: ['red', 'yellow'], 3: ['red', 'green', 'yellow'], 4: ['red', 'green', 'yellow', 'blue'] };
  return (colorsFor[humans] ?? colorsFor[2]!).map((color) => ({ color, human: true }));
}

export default function LudoPlayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ mode: string; humans: string }>();
  const mode: Mode = params.mode === 'four' || params.mode === 'local' ? params.mode : 'duel';
  const humans = Number(params.humans) || 1;
  const progress = useGameProgress();
  const pidgin = progress?.ludo.pidgin ?? true;
  const double = progress?.ludo.double ?? false;

  const seats = useMemo(() => seatsFor(mode, humans), [mode, humans]);
  const [state, setStateRaw] = useState<LudoState>(() => newLudo(seats, double));
  const stateRef = useRef(state);
  const setState = useCallback((next: LudoState) => {
    stateRef.current = next;
    setStateRaw(next);
  }, []);
  const [rollKey, setRollKey] = useState(0);
  const [lastRoll, setLastRoll] = useState<number[]>([]);
  const [selectedDie, setSelectedDie] = useState<number | null>(null);
  const [moving, setMoving] = useState<MovingToken | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  const [callout, setCallout] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const busy = useRef(false);
  const recorded = useRef(false);
  const bubble = useState(() => new Animated.Value(0))[0];

  // Dice preference may load after the first render; a game not yet started follows it.
  useEffect(() => {
    const current = stateRef.current;
    if (current.double !== double && rollKey === 0) setState({ ...current, double });
  }, [double, rollKey, setState]);

  const say = useCallback(
    (key: 'six' | 'sixOut' | 'double' | 'capture' | 'home' | 'noMove') => {
      setCallout(t(pidgin ? `games.ludo.pidginCall.${key}` : `games.ludo.call.${key}`));
      bubble.setValue(0);
      Animated.sequence([
        Animated.timing(bubble, { toValue: 1, duration: 160, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
        Animated.delay(1000),
        Animated.timing(bubble, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    },
    [bubble, pidgin, t],
  );

  const doRoll = useCallback(() => {
    const current = stateRef.current;
    if (busy.current || current.winner !== null || current.dice.length > 0) return;
    const rolled = roll(current, Math.random);
    setLastRoll(rolled.dice);
    setRollKey((key) => key + 1);
    setSelectedDie(null);
    busy.current = true;
    // Let the dice tumble before anything moves.
    setTimeout(() => {
      busy.current = false;
      if (rolled.double && rolled.dice[0] === rolled.dice[1]) say('double');
      else if (rolled.dice.includes(6)) say(rolled.players[rolled.turn]!.tokens.some((p) => p === YARD) ? 'sixOut' : 'six');
      const after = passIfStuck(rolled);
      if (after !== rolled && after.turn !== rolled.turn) say('noMove');
      setState(after);
    }, 750);
  }, [say, setState]);

  const animateMove = useCallback(
    (move: LudoMove) => {
      const current = stateRef.current;
      const color = current.players[move.player]!.color;
      const path = pathOf(color, move);
      const origin = cellOf(color, move.from, move.token);
      const token: MovingToken = {
        color,
        player: move.player,
        token: move.token,
        x: new Animated.Value(origin[0]),
        y: new Animated.Value(origin[1]),
        hop: new Animated.Value(0),
      };
      busy.current = true;
      setMoving(token);
      const steps = path.map(([x, y]) =>
        Animated.parallel([
          Animated.timing(token.x, { toValue: x, duration: HOP_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(token.y, { toValue: y, duration: HOP_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(token.hop, { toValue: 1, duration: HOP_MS / 2, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(token.hop, { toValue: 0, duration: HOP_MS / 2, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          ]),
        ]),
      );
      Animated.sequence(steps).start(() => {
        const next = applyLudoMove(stateRef.current, move);
        setMoving(null);
        setState(next);
        setSelectedDie(null);
        if (move.captures.length > 0) {
          const [x, y] = path[path.length - 1]!;
          const effect: Burst = { x, y, progress: new Animated.Value(0) };
          setBurst(effect);
          Animated.timing(effect.progress, { toValue: 1, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => setBurst(null));
          say('capture');
        } else if (move.to === HOME) {
          say('home');
        }
        busy.current = false;
      });
    },
    [say, setState],
  );

  const current = state.players[state.turn]!;
  const moves = useMemo(() => (moving ? [] : legalMoves(state)), [state, moving]);
  const activeDie = selectedDie ?? (state.dice.length > 0 ? Math.max(...state.dice) : null);
  const movable = useMemo(() => {
    if (!current.human || moving) return new Set<string>();
    return new Set(moves.map((move) => `${move.player}:${move.token}`));
  }, [current.human, moves, moving]);

  // Human turn: one possible move plays itself.
  useEffect(() => {
    if (!current.human || state.winner !== null || moving || busy.current || state.dice.length === 0) return undefined;
    const distinct = new Set(moves.map((move) => `${move.token}:${move.to}`));
    if (moves.length === 0 || distinct.size !== 1) return undefined;
    const timer = setTimeout(() => animateMove(moves[0]!), 450);
    return () => clearTimeout(timer);
  }, [current.human, moves, moving, state, animateMove]);

  // Computer turns: roll, think, move.
  useEffect(() => {
    if (current.human || state.winner !== null || moving) return undefined;
    const timer = setTimeout(() => {
      if (busy.current) return;
      const latest = stateRef.current;
      if (latest.dice.length === 0) doRoll();
      else {
        const options = legalMoves(latest);
        if (options.length > 0) animateMove(chooseLudoMove(latest, options, Math.random));
      }
    }, AI_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [current.human, state, moving, doRoll, animateMove]);

  // The game ends once the first player brings all four home (solo) or one player is left (local).
  const humanSeat = seats.findIndex((seat) => seat.human);
  const over = state.winner !== null;
  useEffect(() => {
    if (!over || recorded.current) return undefined;
    recorded.current = true;
    if (mode !== 'local') {
      const won = state.winner === humanSeat;
      void updateProgress((saved) => ({
        ...saved,
        ludo: { ...saved.ludo, wins: saved.ludo.wins + (won ? 1 : 0), losses: saved.ludo.losses + (won ? 0 : 1) },
      }));
    }
    const timer = setTimeout(() => setShowResult(true), 900);
    return () => clearTimeout(timer);
  }, [over, mode, state.winner, humanSeat]);

  const tapToken = (player: number, token: number) => {
    if (busy.current || player !== state.turn || !current.human) return;
    const forToken = moves.filter((move) => move.token === token);
    if (forToken.length === 0) return;
    const chosen = forToken.find((move) => move.die === activeDie) ?? forToken[0]!;
    animateMove(chosen);
  };

  const restart = () => {
    recorded.current = false;
    setShowResult(false);
    setState(newLudo(seats, double));
    setLastRoll([]);
    setRollKey(0);
  };

  // Which of the rolled dice have been spent this turn.
  const usedDice = useMemo(() => {
    const remaining = [...state.dice];
    return lastRoll.map((value) => {
      const at = remaining.indexOf(value);
      if (at === -1) return true;
      remaining.splice(at, 1);
      return false;
    });
  }, [lastRoll, state.dice]);

  // The tilt widens the near edge, so the board is drawn a little narrower than the screen.
  const boardSize = Math.min((width - 24) * 0.9, 400);
  const tone = LUDO_COLORS[current.color];
  const canRoll = current.human && state.dice.length === 0 && !moving && state.winner === null;
  const winnerColor = state.winner !== null ? state.players[state.winner]!.color : null;
  const nameOf = (seat: number) =>
    mode === 'local' || seat === humanSeat ? t(`games.ludo.color.${state.players[seat]!.color}`) : t('games.ludo.computer', { color: t(`games.ludo.color.${state.players[seat]!.color}`) });

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.ludo.title')} subtitle={t(`games.ludo.${mode}`)} />

      {/* Players */}
      <View style={styles.players}>
        {state.players.map((player, seat) => {
          const home = player.tokens.filter((p) => p >= HOME).length;
          return (
            <View key={player.color} style={[styles.player, seat === state.turn ? { borderColor: LUDO_COLORS[player.color].base } : null]}>
              <Pawn color={player.color} width={18} />
              <View style={styles.flex}>
                <View style={styles.nameRow}>
                  <MediumText fontSize={12} numberOfLines={1}>
                    {t(`games.ludo.color.${player.color}`)}
                  </MediumText>
                  {player.human ? null : <Bot size={12} color={colors.gray} />}
                </View>
                <View style={styles.nameRow} accessibilityLabel={t('games.ludo.home', { count: home })}>
                  <House size={11} color={colors.gray} />
                  <RegularText fontSize={11} color={colors.gray}>
                    {home}/4
                  </RegularText>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.boardWrap}>
        <Board3D state={state} size={boardSize} movable={movable} onTokenPress={tapToken} moving={moving} burst={burst} />
        {callout ? (
          <Animated.View pointerEvents="none" style={[styles.bubble, { opacity: bubble, transform: [{ scale: bubble.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
            <BoldText fontSize={17} color={colors.black}>
              {callout}
            </BoldText>
          </Animated.View>
        ) : null}
      </View>

      {/* Dice and turn */}
      <View style={styles.bottom}>
        <MediumText fontSize={15} color={tone.base} style={styles.center}>
          {state.winner !== null
            ? ''
            : current.human
              ? state.dice.length === 0
                ? t('games.ludo.tapToRoll', { name: nameOf(state.turn) })
                : moves.length > 1
                  ? t('games.ludo.pickToken')
                  : t('games.ludo.moving')
              : t('games.ludo.thinking', { name: nameOf(state.turn) })}
        </MediumText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('games.ludo.roll')}
          disabled={!canRoll}
          onPress={doRoll}
          style={[styles.diceTray, { borderColor: canRoll ? tone.base : gameColors.panelEdge }]}
        >
          {(state.double ? [0, 1] : [0]).map((index) => {
            const value = lastRoll[index] ?? (index === 0 ? 6 : 5);
            const used = rollKey > 0 && state.dice.length > 0 && usedDice[index] === true;
            const die = <Dice3D value={lastRoll[index] ?? null} rollKey={rollKey} size={52} used={used} duration={650 + index * 120} />;
            // With two unused dice, tapping one picks which to move by; otherwise the tray rolls.
            if (!current.human || state.dice.length < 2) {
              return (
                <View key={index} style={styles.die}>
                  {die}
                </View>
              );
            }
            return (
              <Pressable
                key={index}
                accessibilityRole="button"
                accessibilityLabel={t('games.ludo.useDie', { value })}
                onPress={() => setSelectedDie(value)}
                style={[styles.die, activeDie === value ? styles.dieSelected : null]}
              >
                {die}
              </Pressable>
            );
          })}
          {canRoll ? (
            <BoldText fontSize={16} color={colors.white}>
              {t('games.ludo.roll')}
            </BoldText>
          ) : null}
        </Pressable>
      </View>

      <Sheet visible={showResult} closeLabel={t('common.close')}>
        {winnerColor ? (
          <>
            <View style={styles.center}>
              <Pawn color={winnerColor} width={56} />
            </View>
            <BoldText fontSize={24} style={styles.center}>
              {mode !== 'local' && state.winner === humanSeat ? t('games.ludo.youWin') : t('games.ludo.wins', { name: nameOf(state.winner!) })}
            </BoldText>
            <RegularText fontSize={15} color={colors.grayLight} style={styles.center}>
              {t('games.ludo.allHome')}
            </RegularText>
            <Button title={t('games.ludo.again')} icon={<RotateCcw size={18} color={colors.black} />} onPress={restart} />
            <Button title={t('games.ludo.changeMode')} variant="outline" onPress={() => router.back()} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center', alignItems: 'center' },
  players: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  player: {
    flexGrow: 1,
    flexBasis: '22%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: radius.md,
    backgroundColor: gameColors.panel,
    borderWidth: 1.5,
    borderColor: gameColors.panelEdge,
  },
  boardWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bubble: {
    position: 'absolute',
    top: '42%',
    alignSelf: 'center',
    backgroundColor: gameColors.gold,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  bottom: { gap: 10, paddingBottom: 10 },
  diceTray: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    height: 96,
    borderRadius: radius.xl,
    borderWidth: 2,
    backgroundColor: '#0B3D1F',
  },
  die: { padding: 4, borderRadius: radius.md },
  dieSelected: { backgroundColor: '#FFFFFF33' },
});
