import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { RotateCcw } from 'lucide-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, PanResponder, StyleSheet, View, useWindowDimensions } from 'react-native';

import { BoldText, Button, IconButton, MediumText, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import {
  COLS,
  MatchGame,
  ROWS,
  adjacent,
  findMove,
  matchLevel,
  starsFor,
  type Board,
  type Piece,
  type Pos,
} from '@/games/match/engine';
import { PIECE_KEYS, PieceArt } from '@/games/match/Pieces';
import { recordLevel } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { StarsRow } from '@/games/ui';
import { colors, radius } from '@/theme';

/** Points per move left over when the level is won early. */
const MOVE_BONUS = 120;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface PieceViewProps {
  piece: Piece;
  row: number;
  col: number;
  size: number;
  clearing: boolean;
  selected: boolean;
  hinted: boolean;
  /** Made from a match: appears where it is instead of falling in. */
  inPlace: boolean;
}

/** One item on the board. It glides or falls to its cell whenever its cell changes. */
const PieceView = memo(function PieceView({ piece, row, col, size, clearing, selected, hinted, inPlace }: PieceViewProps) {
  const position = useRef(new Animated.ValueXY({ x: col * size, y: inPlace ? row * size : (row - ROWS) * size })).current;
  const scale = useRef(new Animated.Value(inPlace ? 0.2 : 1)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(position, { toValue: { x: col * size, y: row * size }, useNativeDriver: true, speed: 16, bounciness: 5 }).start();
  }, [col, position, row, size]);

  useEffect(() => {
    if (clearing) Animated.timing(scale, { toValue: 0, duration: 190, easing: Easing.in(Easing.back(2)), useNativeDriver: true }).start();
    else Animated.spring(scale, { toValue: selected ? 1.14 : 1, useNativeDriver: true, speed: 20, bounciness: 10 }).start();
  }, [clearing, scale, selected]);

  useEffect(() => {
    if (!hinted) {
      pulse.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 420, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 420, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [hinted, pulse]);

  const pad = size * 0.06;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.piece,
        {
          width: size,
          height: size,
          padding: pad,
          transform: [
            ...position.getTranslateTransform(),
            { scale: Animated.multiply(scale, pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] })) },
          ],
        },
      ]}
    >
      {selected ? <View style={[styles.selection, { borderRadius: size * 0.28 }]} /> : null}
      <PieceArt kind={piece.kind} special={piece.special} size={size - pad * 2} />
    </Animated.View>
  );
});

interface Popup {
  id: number;
  x: number;
  y: number;
  text: string;
}

function ScorePopup({ popup, onDone }: { popup: Popup; onDone: (id: number) => void }) {
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => onDone(popup.id));
  }, [onDone, popup.id, rise]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.popup,
        {
          left: popup.x - 40,
          top: popup.y - 14,
          opacity: rise.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, -36] }) }],
        },
      ]}
    >
      <BoldText fontSize={18} color={gameColors.gold} center>
        {popup.text}
      </BoldText>
    </Animated.View>
  );
}

export default function MatchLevelScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ level: string }>();
  const levelNumber = Math.max(1, Number.parseInt(params.level ?? '1', 10) || 1);
  const level = useMemo(() => matchLevel(levelNumber), [levelNumber]);
  const { width } = useWindowDimensions();
  const size = Math.floor((Math.min(width, 520) - 32 - 12) / COLS);

  const [attempt, setAttempt] = useState(0);
  const game = useMemo(() => new MatchGame(level, level.number * 104729 + 7 + attempt * 31), [level, attempt]);
  const [board, setBoard] = useState<Board>(game.board);
  const [clearing, setClearing] = useState<Set<number>>(new Set());
  const [inPlace, setInPlace] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<Pos | null>(null);
  const [hint, setHint] = useState<[Pos, Pos] | null>(null);
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(level.moves);
  const [collected, setCollected] = useState<Record<number, number>>({});
  const [popups, setPopups] = useState<Popup[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<{ won: boolean; stars: number; score: number } | null>(null);
  const busy = useRef(false);
  const popupId = useRef(0);
  const boardRef = useRef<ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });

  // A fresh game (new level or retry) starts from its own board.
  useEffect(() => {
    setBoard(game.board);
    setScore(0);
    setMovesLeft(level.moves);
    setCollected({});
    setSelected(null);
    setHint(null);
    setResult(null);
    setInPlace(new Set());
    busy.current = false;
  }, [game, level.moves]);

  // After a few idle seconds, gently show a possible move.
  useEffect(() => {
    setHint(null);
    if (result) return undefined;
    const timer = setTimeout(() => {
      if (!busy.current) setHint(findMove(board));
    }, 6000);
    return () => clearTimeout(timer);
  }, [board, result]);

  const goalsMet = (counts: Record<number, number>) => level.goals.every((goal) => (counts[goal.kind] ?? 0) >= goal.count);

  const finish = useCallback(
    (won: boolean, finalScore: number) => {
      const stars = won ? Math.max(1, starsFor(level, finalScore)) : 0;
      setResult({ won, stars, score: finalScore });
      if (won) void recordLevel('match', level.number, stars, finalScore);
    },
    [level],
  );

  const play = async (a: Pos, b: Pos) => {
    if (busy.current || result || !adjacent(a, b)) return;
    busy.current = true;
    setSelected(null);
    setHint(null);
    const outcome = game.swap(a, b);
    setBoard(outcome.swapped);
    await wait(170);
    if (!outcome.valid) {
      setBoard(game.board);
      await wait(200);
      busy.current = false;
      return;
    }
    const moves = movesLeft - 1;
    setMovesLeft(moves);
    let total = score;
    const counts = { ...collected };
    for (const [index, step] of outcome.steps.entries()) {
      setClearing(new Set(step.cleared.map((c) => c.piece.id)));
      const middle = step.cleared[Math.floor(step.cleared.length / 2)];
      if (middle) {
        popupId.current += 1;
        const popup = { id: popupId.current, x: (middle.col + 0.5) * size + 6, y: (middle.row + 0.5) * size + 6, text: `+${step.score}` };
        setPopups((current) => [...current, popup]);
      }
      if (index > 0 && index % 2 === 0) setNotice(t(index >= 4 ? 'games.cheerBig' : 'games.cheer'));
      await wait(200);
      total += step.score;
      for (const cleared of step.cleared) counts[cleared.piece.kind] = (counts[cleared.piece.kind] ?? 0) + 1;
      setScore(total);
      setCollected({ ...counts });
      setInPlace(new Set(step.created.map((c) => c.piece.id)));
      setClearing(new Set());
      setBoard(step.board);
      await wait(260);
    }
    if (outcome.reshuffled) {
      setNotice(t('games.reshuffled'));
      setBoard(outcome.final);
      await wait(400);
    }
    setTimeout(() => setNotice(null), 900);

    if (total >= level.stars[0] && goalsMet(counts)) {
      const bonus = moves * MOVE_BONUS;
      setScore(total + bonus);
      finish(true, total + bonus);
    } else if (moves <= 0) {
      finish(false, total);
    }
    busy.current = false;
  };

  const cellAt = (pageX: number, pageY: number): Pos | null => {
    const col = Math.floor((pageX - origin.current.x - 6) / size);
    const row = Math.floor((pageY - origin.current.y - 6) / size);
    return row >= 0 && row < ROWS && col >= 0 && col < COLS ? { row, col } : null;
  };

  const latest = useRef({ play, selected, cellAt });
  latest.current = { play, selected, cellAt };

  const responder = useMemo(() => {
    let start: Pos | null = null;
    let swiped = false;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) => {
        start = latest.current.cellAt(event.nativeEvent.pageX, event.nativeEvent.pageY);
        swiped = false;
      },
      onPanResponderMove: (_, gesture) => {
        if (!start || swiped) return;
        const threshold = size * 0.35;
        if (Math.abs(gesture.dx) < threshold && Math.abs(gesture.dy) < threshold) return;
        swiped = true;
        const horizontal = Math.abs(gesture.dx) > Math.abs(gesture.dy);
        const target = horizontal
          ? { row: start.row, col: start.col + (gesture.dx > 0 ? 1 : -1) }
          : { row: start.row + (gesture.dy > 0 ? 1 : -1), col: start.col };
        if (target.row >= 0 && target.row < ROWS && target.col >= 0 && target.col < COLS) void latest.current.play(start, target);
      },
      onPanResponderRelease: () => {
        if (!start || swiped) return;
        // A tap selects; a second tap on a neighbour swaps.
        const current = latest.current.selected;
        if (current && adjacent(current, start)) void latest.current.play(current, start);
        else if (current && current.row === start.row && current.col === start.col) setSelected(null);
        else setSelected(start);
      },
    });
  }, [size]);

  const pieces = useMemo(() => {
    const list: { piece: Piece; row: number; col: number }[] = [];
    board.forEach((line, row) => line.forEach((piece, col) => piece && list.push({ piece, row, col })));
    return list;
  }, [board]);

  const isHinted = (row: number, col: number) => !!hint && hint.some((p) => p.row === row && p.col === col);
  const progressWidth = Math.min(1, score / level.stars[2]);
  const removePopup = useCallback((id: number) => setPopups((current) => current.filter((p) => p.id !== id)), []);

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader
        title={t('games.levelN', { level: level.number })}
        subtitle={t('games.matchTitle')}
        right={
          <IconButton label={t('games.restart')} onPress={() => setAttempt((n) => n + 1)} size={40}>
            <RotateCcw size={18} color={colors.white} />
          </IconButton>
        }
      />

      <View style={styles.hud}>
        <View style={styles.movesBox}>
          <BoldText fontSize={28} color={movesLeft <= 3 ? gameColors.red : colors.white}>
            {movesLeft}
          </BoldText>
          <RegularText fontSize={11} color={colors.gray}>
            {t('games.movesLeft')}
          </RegularText>
        </View>
        <View style={styles.scoreBox}>
          <View style={styles.scoreRow}>
            <BoldText fontSize={18}>{score.toLocaleString()}</BoldText>
            <StarsRow stars={starsFor(level, score)} size={14} />
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progressWidth * 100}%` }]} />
            {level.stars.map((needed) => (
              <View key={needed} style={[styles.tick, { left: `${(needed / level.stars[2]) * 100}%` }]} />
            ))}
          </View>
          <RegularText fontSize={11} color={colors.gray}>
            {t('games.target', { score: level.stars[0].toLocaleString() })}
          </RegularText>
        </View>
      </View>

      {level.goals.length > 0 ? (
        <View style={styles.goals}>
          {level.goals.map((goal) => {
            const left = Math.max(0, goal.count - (collected[goal.kind] ?? 0));
            return (
              <View key={goal.kind} style={styles.goal} accessible accessibilityLabel={t('games.collect', { count: left, item: t(`games.piece.${PIECE_KEYS[goal.kind]}`) })}>
                <PieceArt kind={goal.kind} special="none" size={28} />
                <BoldText fontSize={16} color={left === 0 ? gameColors.green : colors.white}>
                  {left === 0 ? '✓' : left}
                </BoldText>
              </View>
            );
          })}
        </View>
      ) : null}

      <View
        ref={boardRef}
        onLayout={() => boardRef.current?.measureInWindow((x: number, y: number) => (origin.current = { x, y }))}
        {...responder.panHandlers}
        style={[styles.board, { width: size * COLS + 12, height: size * ROWS + 12 }]}
      >
        {Array.from({ length: ROWS * COLS }, (_, i) => {
          const row = Math.floor(i / COLS);
          const col = i % COLS;
          return (
            <View
              key={i}
              pointerEvents="none"
              style={[
                styles.cell,
                { left: 6 + col * size, top: 6 + row * size, width: size, height: size },
                (row + col) % 2 === 0 ? styles.cellLight : null,
              ]}
            />
          );
        })}
        <View pointerEvents="none" style={[styles.layer, { width: size * COLS, height: size * ROWS }]}>
          {pieces.map(({ piece, row, col }) => (
            <PieceView
              key={piece.id}
              piece={piece}
              row={row}
              col={col}
              size={size}
              clearing={clearing.has(piece.id)}
              selected={!!selected && selected.row === row && selected.col === col}
              hinted={isHinted(row, col)}
              inPlace={inPlace.has(piece.id)}
            />
          ))}
        </View>
        {popups.map((popup) => (
          <ScorePopup key={popup.id} popup={popup} onDone={removePopup} />
        ))}
      </View>

      <View style={styles.noticeRow}>
        {notice ? (
          <MediumText fontSize={15} color={gameColors.gold} center>
            {notice}
          </MediumText>
        ) : null}
      </View>

      <Sheet visible={result !== null} closeLabel={t('common.close')}>
        {result ? (
          <>
            <BoldText fontSize={24} center>
              {result.won ? t('games.levelWon') : t('games.levelLost')}
            </BoldText>
            <View style={styles.resultStars}>
              <StarsRow stars={result.stars} size={36} gap={10} />
            </View>
            <RegularText fontSize={15} color={colors.gray} center>
              {t('games.finalScore', { score: result.score.toLocaleString() })}
            </RegularText>
            {result.won ? (
              <Button
                title={t('games.nextLevel')}
                variant="primary"
                onPress={() => router.replace({ pathname: '/games/match/[level]', params: { level: String(level.number + 1) } })}
              />
            ) : null}
            <Button title={t('games.tryAgain')} variant={result.won ? 'outline' : 'primary'} onPress={() => setAttempt((n) => n + 1)} />
            <Button title={t('games.allLevels')} variant="outline" onPress={() => router.dismissTo('/games/match')} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hud: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  movesBox: {
    width: 84,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  scoreBox: {
    flex: 1,
    gap: 6,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
    padding: 12,
  },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#FFFFFF1A', overflow: 'visible' },
  fill: { height: 8, borderRadius: 4, backgroundColor: gameColors.gold },
  tick: { position: 'absolute', top: -2, width: 2, height: 12, marginLeft: -1, backgroundColor: colors.white },
  goals: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  goal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  board: {
    alignSelf: 'center',
    borderRadius: 18,
    backgroundColor: gameColors.mat,
    borderWidth: 2,
    borderColor: gameColors.woodLight,
    overflow: 'hidden',
  },
  cell: { position: 'absolute', backgroundColor: gameColors.matLine, borderRadius: 6 },
  cellLight: { backgroundColor: gameColors.matLight },
  layer: { position: 'absolute', left: 6, top: 6, overflow: 'hidden' },
  piece: { position: 'absolute', left: 0, top: 0 },
  selection: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: colors.white, backgroundColor: '#FFFFFF22' },
  popup: { position: 'absolute', width: 80 },
  noticeRow: { height: 34, justifyContent: 'center' },
  resultStars: { alignItems: 'center', paddingVertical: 6 },
});
