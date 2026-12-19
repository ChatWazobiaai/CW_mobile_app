import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Eye, Hash, RotateCcw } from 'lucide-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { BoldText, Button, IconButton, MediumText, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { recordLevel } from '@/games/progress';
import { PROVERBS, proverbLanguage } from '@/games/proverbs';
import { isSolved, puzzleLevel, puzzleStars, shuffledTiles, slide, type Tiles } from '@/games/puzzle/engine';
import { PatternPicture, PatternTile, patternShapes, type Shape } from '@/games/puzzle/Pattern';
import { gameColors } from '@/games/theme';
import { StarsRow } from '@/games/ui';
import { colors, radius } from '@/theme';

const GAP = 3;

interface TileProps {
  tile: number;
  cell: number;
  size: number;
  step: number;
  shapes: Shape[];
  showNumber: boolean;
  onPress: (cell: number) => void;
  label: string;
}

/** One square of cloth; it glides to its new cell whenever it moves. */
const TileView = memo(function TileView({ tile, cell, size, step, shapes, showNumber, onPress, label }: TileProps) {
  const to = (c: number) => ({ x: (c % size) * step, y: Math.floor(c / size) * step });
  const position = useRef(new Animated.ValueXY(to(cell))).current;
  useEffect(() => {
    Animated.spring(position, { toValue: to(cell), useNativeDriver: true, speed: 22, bounciness: 4 }).start();
    // `to` only depends on size and step, which are listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cell, position, size, step]);
  const pixels = step - GAP;
  return (
    <Animated.View style={[styles.tile, { width: pixels, height: pixels, transform: position.getTranslateTransform() }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onPress(cell)} style={styles.fill}>
        <PatternTile shapes={shapes} size={size} tile={tile} pixels={pixels} />
        {showNumber ? (
          <View style={styles.number}>
            <BoldText fontSize={12} color={colors.white}>
              {tile + 1}
            </BoldText>
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
});

export default function PuzzleBoardScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ level?: string }>();
  const number = Math.max(1, Number.parseInt(params.level ?? '1', 10) || 1);
  const level = useMemo(() => puzzleLevel(number, PROVERBS.length), [number]);
  const shapes = useMemo(() => patternShapes(level), [level]);
  const [attempt, setAttempt] = useState(0);
  const [tiles, setTiles] = useState<Tiles>(() => shuffledTiles(level));
  const [moves, setMoves] = useState(0);
  const [peek, setPeek] = useState(false);
  const [numbers, setNumbers] = useState(false);
  const [result, setResult] = useState<{ stars: number } | null>(null);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    setTiles(shuffledTiles(level));
    setMoves(0);
    setResult(null);
    setComplete(false);
  }, [attempt, level]);

  const boardSize = Math.min(width - 32, 420);
  const step = (boardSize - GAP) / level.size;
  const gapTile = level.size * level.size - 1;

  const onPress = useCallback(
    (cell: number) => {
      if (complete) return;
      const { tiles: next, moved } = slide(tiles, level.size, cell);
      if (moved === 0) return;
      setTiles(next);
      setMoves((n) => n + 1);
    },
    [complete, level.size, tiles],
  );

  useEffect(() => {
    if (complete || moves === 0 || !isSolved(tiles)) return;
    setComplete(true);
    void recordLevel('puzzle', level.number, puzzleStars(level, moves));
  }, [complete, level, moves, tiles]);

  // Show the result a moment after the finished cloth appears. This runs apart
  // from the effect above, which re-runs once `complete` changes.
  useEffect(() => {
    if (!complete) return undefined;
    const timer = setTimeout(() => setResult({ stars: puzzleStars(level, moves) }), 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- moves is fixed once complete
  }, [complete, level]);

  const proverb = PROVERBS[level.proverb]!;
  const lang = proverbLanguage(i18n.language);

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader
        title={t('games.levelN', { level: number })}
        subtitle={t('games.puzzleTitle')}
        right={
          <View style={styles.actions}>
            <IconButton label={t('games.numbers')} onPress={() => setNumbers((on) => !on)} backgroundColor={numbers ? gameColors.gold : undefined}>
              <Hash size={18} color={numbers ? colors.black : colors.white} />
            </IconButton>
            <IconButton label={t('games.restart')} onPress={() => setAttempt((n) => n + 1)}>
              <RotateCcw size={18} color={colors.white} />
            </IconButton>
          </View>
        }
      />
      <View style={styles.hud}>
        <View style={styles.stat}>
          <RegularText fontSize={12} color={colors.gray}>
            {t('games.movesMade')}
          </RegularText>
          <BoldText fontSize={22}>{moves}</BoldText>
        </View>
        <View style={styles.stat}>
          <RegularText fontSize={12} color={colors.gray}>
            {t('games.par')}
          </RegularText>
          <BoldText fontSize={22} color={gameColors.gold}>
            {level.par}
          </BoldText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('games.peek')}
          onPressIn={() => setPeek(true)}
          onPressOut={() => setPeek(false)}
          style={({ pressed }) => [styles.peek, pressed ? styles.peekOn : null]}
        >
          <Eye size={18} color={peek ? colors.black : colors.white} />
          <MediumText fontSize={13} color={peek ? colors.black : colors.white}>
            {t('games.peek')}
          </MediumText>
        </Pressable>
      </View>

      <View style={[styles.board, { width: boardSize + GAP, height: boardSize + GAP }]}>
        {tiles.map((tile, cell) =>
          tile === gapTile ? null : (
            <TileView
              key={tile}
              tile={tile}
              cell={cell}
              size={level.size}
              step={step}
              shapes={shapes}
              showNumber={numbers}
              onPress={onPress}
              label={t('games.tileLabel', { number: tile + 1 })}
            />
          ),
        )}
        {complete || peek ? (
          <View style={[styles.picture, { opacity: complete ? 1 : 0.96 }]} pointerEvents="none">
            <PatternPicture shapes={shapes} pixels={boardSize - GAP} />
          </View>
        ) : null}
      </View>

      <RegularText fontSize={13} color={colors.gray} center style={styles.hint}>
        {t('games.puzzleHint')}
      </RegularText>

      <Sheet visible={result !== null} closeLabel={t('common.close')}>
        {result ? (
          <>
            <BoldText fontSize={24} center>
              {t('games.solvedTitle')}
            </BoldText>
            <View style={styles.resultStars}>
              <StarsRow stars={result.stars} size={34} gap={10} />
            </View>
            <RegularText fontSize={14} color={colors.gray} center>
              {t('games.solvedIn', { moves, par: level.par })}
            </RegularText>
            <View style={styles.proverb}>
              {proverb.original ? (
                <BoldText fontSize={17} color={gameColors.gold} center>
                  {proverb.original}
                </BoldText>
              ) : null}
              <MediumText fontSize={16} center>
                {proverb.text[lang]}
              </MediumText>
              <RegularText fontSize={12} color={colors.gray} center>
                {proverb.origin[lang]}
              </RegularText>
            </View>
            <Button
              title={t('games.nextLevel')}
              variant="primary"
              onPress={() => router.replace({ pathname: '/games/puzzle/[level]', params: { level: String(number + 1) } })}
            />
            <Button title={t('games.tryAgain')} variant="outline" onPress={() => setAttempt((n) => n + 1)} />
            <Button title={t('games.allLevels')} variant="outline" onPress={() => router.dismissTo('/games/puzzle')} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8 },
  hud: { flexDirection: 'row', gap: 10, alignItems: 'stretch', marginBottom: 14 },
  stat: {
    flex: 1,
    padding: 10,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
    alignItems: 'center',
  },
  peek: {
    flex: 1.2,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  peekOn: { backgroundColor: gameColors.gold, borderColor: gameColors.gold },
  board: {
    alignSelf: 'center',
    borderRadius: radius.md,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.woodLight,
    overflow: 'hidden',
  },
  tile: { position: 'absolute', left: GAP, top: GAP, borderRadius: 6, overflow: 'hidden' },
  fill: { flex: 1 },
  number: {
    position: 'absolute',
    left: 4,
    top: 4,
    minWidth: 22,
    paddingHorizontal: 5,
    borderRadius: 11,
    backgroundColor: '#000000AA',
    alignItems: 'center',
  },
  picture: { position: 'absolute', left: GAP, top: GAP, borderRadius: 6, overflow: 'hidden' },
  hint: { marginTop: 14 },
  resultStars: { alignItems: 'center', paddingVertical: 6 },
  proverb: {
    gap: 6,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
});
