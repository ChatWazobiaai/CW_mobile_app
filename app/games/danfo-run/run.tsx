import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Bike, ChevronsUp, Footprints, Gem, Library, Magnet, Pause, Play, RotateCcw, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, AppState, Easing, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BoldText, Button, MediumText, RegularText, Screen, Sheet } from '@/components/ui';
import { DanfoScene } from '@/games/danfo/Scene';
import { POWER_SECONDS, newRun, shownScore, step, steer, type DanfoState, type Move, type PowerKind, type Ride } from '@/games/danfo/engine';
import { addToBank, loadProgress, updateProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { WORD_LANGUAGES, itemsFor, type WordItem, type WordLanguage } from '@/games/words/data';
import { useToast } from '@/providers/ToastProvider';
import { colors, radius } from '@/theme';

type Phase = 'ready' | 'running' | 'paused' | 'over';
const SWIPE = 22;
/** Scores that earn a cheer while running. */
const MILESTONES = [1000, 2500, 5000, 10000, 20000];

const POWER_ICONS: Record<PowerKind, typeof Magnet> = { magnet: Magnet, double: ChevronsUp, boost: Bike, sneakers: Footprints };

/** A word for a Word Orb: from the language being learned in Language Builder, else any; new words first. */
function orbWord(language: string | null, bank: Record<string, unknown>, taken: Set<string>): WordItem {
  const code: WordLanguage = language && (WORD_LANGUAGES as readonly string[]).includes(language) ? (language as WordLanguage) : WORD_LANGUAGES[Math.floor(Math.random() * WORD_LANGUAGES.length)]!;
  const pool = [...itemsFor(code, 'everyday'), ...itemsFor(code, 'phrases')].filter((item) => !taken.has(item.key));
  const fresh = pool.filter((item) => !bank[item.key]);
  const from = fresh.length ? fresh : pool.length ? pool : itemsFor(code, 'everyday');
  return from[Math.floor(Math.random() * from.length)]!;
}

export default function DanfoRunScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ ride?: string }>();
  const ride: Ride = params.ride === 'danfo' ? 'danfo' : 'foot';
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const game = useRef<DanfoState>(newRun(ride));
  const milestone = useRef(0);
  const bestRef = useRef(0);
  const [, setFrame] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const phaseRef = useRef<Phase>('ready');
  const [words, setWords] = useState<WordItem[]>([]);
  const [orb, setOrb] = useState<WordItem | null>(null);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const orbAnim = useState(() => new Animated.Value(0))[0];
  const flash = useState(() => new Animated.Value(0))[0];
  const wordsRef = useRef<WordItem[]>([]);

  const setPhaseBoth = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  useEffect(() => {
    void loadProgress().then((progress) => {
      setBest(progress.danfo.best);
      bestRef.current = progress.danfo.best;
    });
  }, []);

  const showOrb = useCallback(
    (word: WordItem) => {
      setOrb(word);
      orbAnim.setValue(0);
      Animated.sequence([
        Animated.timing(orbAnim, { toValue: 1, duration: 220, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
        Animated.delay(2200),
        Animated.timing(orbAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setOrb(null);
      });
    },
    [orbAnim],
  );

  const finish = useCallback(() => {
    const run = game.current;
    const score = shownScore(run);
    setPhaseBoth('over');
    Animated.sequence([
      Animated.timing(flash, { toValue: 1, duration: 80, useNativeDriver: true }),
      Animated.timing(flash, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
    void updateProgress((saved) => {
      const beaten = score > saved.danfo.best && saved.danfo.runs > 0;
      setNewBest(score > saved.danfo.best);
      if (beaten) toast.success(t('danfo.newBestToast', { score: score.toLocaleString() }));
      return {
        ...saved,
        danfo: {
          ride,
          best: Math.max(saved.danfo.best, score),
          cowries: saved.danfo.cowries + run.cowries,
          gems: saved.danfo.gems + run.gems,
          runs: saved.danfo.runs + 1,
        },
      };
    }).then((saved) => setBest(saved.danfo.best));
    if (wordsRef.current.length) void addToBank(wordsRef.current.map((word) => word.key), 'danfo');
  }, [flash, setPhaseBoth, ride, toast, t]);

  // The game loop: runs only while playing.
  useEffect(() => {
    if (phase !== 'running') return undefined;
    let frame = 0;
    let last = Date.now();
    // Redraws follow the phone: every frame while it keeps up, at most 30 a second once frames run
    // long, so a busy phone stays smooth instead of stuttering. The game itself steps every frame.
    let averageGap = 16;
    let lastDrawn = 0;
    let struggling = false;
    let bankCache: Record<string, unknown> = {};
    let builderLanguage: string | null = null;
    void loadProgress().then((progress) => {
      bankCache = progress.bank;
      builderLanguage = progress.builder.language;
    });
    const tick = () => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      averageGap = averageGap * 0.9 + (now - last) * 0.1;
      last = now;
      const { events } = step(game.current, dt);
      for (const event of events) {
        if (event.kind === 'orb') {
          const word = orbWord(builderLanguage, bankCache, new Set(wordsRef.current.map((item) => item.key)));
          wordsRef.current = [...wordsRef.current, word];
          setWords(wordsRef.current);
          showOrb(word);
        }
      }
      const points = shownScore(game.current);
      const next = MILESTONES[milestone.current];
      if (next !== undefined && points >= next) {
        milestone.current += 1;
        toast.info(t('danfo.milestone', { score: next.toLocaleString() }));
      }
      // Once it falls behind it stays at 30 for this run, rather than flipping back and forth.
      if (averageGap > 22) struggling = true;
      const minGap = struggling ? 33 : 0;
      if (now - lastDrawn >= minGap || game.current.over) {
        lastDrawn = now;
        setFrame((n) => n + 1);
      }
      if (game.current.over) {
        finish();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, finish, showOrb, toast, t]);

  // Leaving the app pauses the run.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && phaseRef.current === 'running') setPhaseBoth('paused');
    });
    return () => subscription.remove();
  }, [setPhaseBoth]);

  const fired = useRef(false);
  const swipe = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        fired.current = false;
        // The first touch starts the run; its swipe then counts as a move.
        if (phaseRef.current === 'ready') setPhaseBoth('running');
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, gesture) => {
        if (fired.current || phaseRef.current !== 'running') return;
        // phaseRef flips before React re-renders, so the very first swipe already steers.
        const { dx, dy } = gesture;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
        fired.current = true;
        const move: Move = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'slide';
        steer(game.current, move);
      },
    }),
  ).current;

  const restart = () => {
    game.current = newRun(ride);
    milestone.current = 0;
    wordsRef.current = [];
    setWords([]);
    setOrb(null);
    setNewBest(false);
    setFrame((n) => n + 1);
    setPhaseBoth('running');
  };

  const run = game.current;
  const activePowers = (Object.keys(run.powers) as PowerKind[]).filter((power) => run.powers[power] > 0);

  // The pause and game-over panels change only with the phase, so they aren't rebuilt every frame.
  const sheets = useMemo(
    () => (
      <>
      <Sheet visible={phase === 'paused'} onClose={() => setPhaseBoth('running')} closeLabel={t('danfo.resume')}>
        <BoldText fontSize={22} style={styles.center}>
          {t('danfo.paused')}
        </BoldText>
        <Button title={t('danfo.resume')} icon={<Play size={18} color={colors.black} />} onPress={() => setPhaseBoth('running')} />
        <Button title={t('danfo.restart')} variant="outline" onPress={restart} />
        <Button title={t('danfo.quit')} variant="outline" onPress={() => router.dismissTo('/games/danfo-run')} />
      </Sheet>

      <Sheet visible={phase === 'over'} closeLabel={t('common.close')}>
        <MediumText fontSize={14} color={gameColors.gold} style={styles.center}>
          {newBest ? t('danfo.newBest') : t('danfo.best', { score: best.toLocaleString() })}
        </MediumText>
        <BoldText fontSize={40} style={styles.center}>
          {shownScore(run).toLocaleString()}
        </BoldText>
        <RegularText fontSize={15} color={colors.grayLight} style={styles.center}>
          {t('danfo.summary', { metres: Math.floor(run.distance), cowries: run.cowries, gems: run.gems })}
        </RegularText>
        {words.length ? (
          <View style={styles.wordList}>
            <MediumText fontSize={13} color={colors.gray}>
              {t('danfo.wordsLearned', { count: words.length })}
            </MediumText>
            {words.map((word) => (
              <RegularText key={word.key} fontSize={15}>
                {word.text} · {t(word.meaningKey)}
              </RegularText>
            ))}
          </View>
        ) : null}
        <Button title={t('danfo.again')} icon={<RotateCcw size={18} color={colors.black} />} onPress={restart} />
        {words.length ? <Button title={t('words.bank.open')} variant="outline" icon={<Library size={18} color={colors.white} />} onPress={() => router.replace('/games/words')} /> : null}
        <Button title={t('danfo.quit')} variant="outline" onPress={() => router.dismissTo('/games/danfo-run')} />
      </Sheet>
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phase, best, newBest, words, ride],
  );

  return (
    <Screen backgroundColor="#000000" padded={false} edges={[]}>
      <View style={styles.flex} onLayout={(event) => setSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })} {...swipe.panHandlers}>
        {size.width > 0 ? <DanfoScene state={run} width={size.width} height={size.height} /> : null}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, { opacity: flash }]} />

        {/* HUD */}
        <View style={[styles.hud, { top: insets.top + 8 }]} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={phase === 'running' ? t('danfo.pause') : t('common.close')}
            onPress={() => (phase === 'running' ? setPhaseBoth('paused') : router.dismissTo('/games/danfo-run'))}
            style={[styles.hudButton, styles.hudLeft]}
          >
            {phase === 'running' ? <Pause size={20} color={colors.white} /> : <X size={20} color={colors.white} />}
          </Pressable>
          <View style={styles.scoreBox}>
            <BoldText fontSize={26}>{shownScore(run).toLocaleString()}</BoldText>
            <View style={styles.counts}>
              <View style={styles.count}>
                <View style={styles.cowrie} />
                <MediumText fontSize={14}>{run.cowries}</MediumText>
              </View>
              <View style={styles.count}>
                <Gem size={14} color={gameColors.green} />
                <MediumText fontSize={14}>{run.gems}</MediumText>
              </View>
            </View>
          </View>
        </View>
        {activePowers.length ? (
          <View style={[styles.powers, { top: insets.top + 84 }]} pointerEvents="none">
            {activePowers.map((power) => {
              const Icon = POWER_ICONS[power];
              return (
                <View key={power} style={styles.power}>
                  <Icon size={16} color={colors.black} />
                  <MediumText fontSize={12} color={colors.black}>
                    {t(ride === 'danfo' && power === 'boost' ? 'danfo.power.nitro' : `danfo.power.${power}`)}
                  </MediumText>
                  <View style={styles.powerTrack}>
                    <View style={[styles.powerFill, { width: `${(run.powers[power] / POWER_SECONDS[power]) * 100}%` }]} />
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {orb ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.orb, { top: insets.top + 150, opacity: orbAnim, transform: [{ scale: orbAnim.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}
          >
            <MediumText fontSize={12} color={colors.black}>
              {t('danfo.orbTitle')}
            </MediumText>
            <BoldText fontSize={24} color={colors.black}>
              {orb.text}
            </BoldText>
            <RegularText fontSize={14} color={colors.black}>
              {t(orb.meaningKey)} · /{orb.say}/
            </RegularText>
          </Animated.View>
        ) : null}

        {phase === 'ready' ? (
          <View style={styles.overlay} pointerEvents="none">
            <BoldText fontSize={28} style={styles.center}>
              {t('danfo.swipeToStart')}
            </BoldText>
            <RegularText fontSize={15} color={colors.grayLight} style={styles.center}>
              {t(ride === 'danfo' ? 'danfo.controlsDrive' : 'danfo.controls')}
            </RegularText>
          </View>
        ) : null}
      </View>

      {sheets}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  flash: { backgroundColor: '#FFFFFF' },
  hud: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  hudLeft: { position: 'absolute', left: 0, top: 0 },
  hudButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'center' },
  scoreBox: { alignItems: 'center', gap: 2, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.lg, backgroundColor: '#00000066' },
  counts: { flexDirection: 'row', gap: 12 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cowrie: { width: 10, height: 14, borderRadius: 5, backgroundColor: '#FBF3E0', borderWidth: 1, borderColor: '#C9A66B' },
  powers: { position: 'absolute', right: 16, gap: 6, alignItems: 'flex-end' },
  power: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: gameColors.gold },
  powerTrack: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#00000033', overflow: 'hidden' },
  powerFill: { height: 4, backgroundColor: colors.black },
  orb: { position: 'absolute', alignSelf: 'center', alignItems: 'center', gap: 2, paddingHorizontal: 20, paddingVertical: 12, borderRadius: radius.xl, backgroundColor: gameColors.gold },
  overlay: { position: 'absolute', left: 24, right: 24, top: '38%', gap: 8, padding: 18, borderRadius: radius.xl, backgroundColor: '#000000AA' },
  wordList: { gap: 4, padding: 12, borderRadius: radius.lg, backgroundColor: gameColors.panel },
});
