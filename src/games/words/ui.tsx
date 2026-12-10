import { Mic, Shuffle, Square, Volume2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { BoldText, MediumText, RegularText } from '@/components/ui';
import { usePlayback } from '@/services/audioPlayback';
import { colors, radius } from '@/theme';

import { gameColors } from '../theme';
import { playWord } from './audio';
import { LANGUAGE_NAMES, WORD_LANGUAGES, shuffle, type WordItem, type WordLanguage } from './data';

export type LanguageChoice = WordLanguage | 'mix';

/** A grid of the languages taught, optionally with Random Mix. */
export function LanguagePicker({ value, onChange, withMix = false }: { value: LanguageChoice | null; onChange: (choice: LanguageChoice) => void; withMix?: boolean }) {
  const { t } = useTranslation();
  const choices: LanguageChoice[] = withMix ? [...WORD_LANGUAGES, 'mix'] : [...WORD_LANGUAGES];
  return (
    <View style={styles.languages}>
      {choices.map((choice) => {
        const active = value === choice;
        return (
          <Pressable
            key={choice}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(choice)}
            style={({ pressed }) => [styles.language, active ? styles.languageOn : null, pressed ? styles.pressed : null]}
          >
            {choice === 'mix' ? <Shuffle size={14} color={active ? colors.black : colors.white} /> : null}
            <MediumText fontSize={14} color={active ? colors.black : colors.white}>
              {choice === 'mix' ? t('words.mix') : LANGUAGE_NAMES[choice]}
            </MediumText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Speaker button that plays a word and shows while it is loading or playing. */
export function ListenButton({ item, size = 48, onError }: { item: WordItem; size?: number; onError?: () => void }) {
  const { t } = useTranslation();
  const playback = usePlayback(`word:${item.key}`);
  const [loading, setLoading] = useState(false);
  const press = () => {
    setLoading(true);
    playWord(item)
      .catch(() => onError?.())
      .finally(() => setLoading(false));
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('words.listen')}
      onPress={press}
      style={({ pressed }) => [styles.round, { width: size, height: size, borderRadius: size / 2 }, playback.playing ? styles.roundOn : null, pressed ? styles.pressed : null]}
    >
      {loading ? <ActivityIndicator size="small" color={colors.white} /> : <Volume2 size={size * 0.46} color={playback.playing ? colors.black : colors.white} />}
    </Pressable>
  );
}

/** The word, how to sound it out, and what it means. */
export function WordCard({ item, showHint, showMeaning = true, onAudioError }: { item: WordItem; showHint: boolean; showMeaning?: boolean; onAudioError?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <MediumText fontSize={12} color={gameColors.gold}>
          {LANGUAGE_NAMES[item.language].toUpperCase()}
        </MediumText>
        <ListenButton item={item} size={44} onError={onAudioError} />
      </View>
      <BoldText fontSize={item.text.length > 24 ? 22 : 30} style={styles.center}>
        {item.text}
      </BoldText>
      {showHint ? (
        <MediumText fontSize={15} color={gameColors.gold} style={styles.center}>
          /{item.say}/
        </MediumText>
      ) : null}
      {showMeaning ? (
        <RegularText fontSize={15} color={colors.grayLight} style={styles.center}>
          {t(item.meaningKey)}
        </RegularText>
      ) : null}
      {showMeaning && item.literal ? (
        <RegularText fontSize={13} color={colors.gray} style={styles.center}>
          {t('words.literally', { text: t(`words.literal.${item.literal}`) })}
        </RegularText>
      ) : null}
    </View>
  );
}

/** Tap the pieces in order to build the word or phrase. Calls onDone(true) when built right, onDone(false) on a wrong full build. */
export function BuildTiles({ pieces, onDone, disabled }: { pieces: string[]; onDone: (right: boolean) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  const tiles = useMemo(() => {
    const indexed = pieces.map((text, index) => ({ text, index }));
    let mixed = shuffle(indexed);
    // Never start already solved.
    for (let tries = 0; tries < 5 && pieces.length > 1 && mixed.every((tile, i) => tile.text === pieces[i]); tries += 1) mixed = shuffle(indexed);
    return mixed;
  }, [pieces]);
  const [picked, setPicked] = useState<number[]>([]);
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => setPicked([]), [pieces]);

  const tap = (position: number) => {
    if (disabled || picked.includes(position)) return;
    const next = [...picked, position];
    setPicked(next);
    if (next.length < pieces.length) return;
    const right = next.every((tilePosition, i) => tiles[tilePosition]!.text === pieces[i]);
    if (!right) {
      Animated.sequence(
        [10, -10, 6, -6, 0].map((toValue) => Animated.timing(shake, { toValue, duration: 50, easing: Easing.linear, useNativeDriver: true })),
      ).start(() => setPicked([]));
    }
    onDone(right);
  };

  const joiner = pieces.some((piece) => piece.length > 1 && !/[぀-ヿ一-龯]/.test(piece)) ? ' ' : '';
  return (
    <View style={styles.build}>
      <Animated.View style={[styles.answer, { transform: [{ translateX: shake }] }]}>
        <BoldText fontSize={20} style={styles.center}>
          {picked.length ? picked.map((position) => tiles[position]!.text).join(joiner) : ' '}
        </BoldText>
      </Animated.View>
      <View style={styles.tiles}>
        {tiles.map((tile, position) => {
          const used = picked.includes(position);
          return (
            <Pressable
              key={`${tile.index}-${tile.text}`}
              accessibilityRole="button"
              accessibilityLabel={tile.text}
              accessibilityState={{ disabled: used }}
              disabled={used || disabled}
              onPress={() => tap(position)}
              style={({ pressed }) => [styles.tile, used ? styles.tileUsed : null, pressed ? styles.pressed : null]}
            >
              <BoldText fontSize={18} color={colors.black}>
                {tile.text}
              </BoldText>
            </Pressable>
          );
        })}
      </View>
      {picked.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => setPicked((current) => current.slice(0, -1))} style={styles.undo}>
          <MediumText fontSize={14} color={colors.gray}>
            {t('words.undo')}
          </MediumText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Big round record button with a pulsing ring while recording. */
export function MicButton({ recording, busy, levels, onPress, label }: { recording: boolean; busy: boolean; levels: number[]; onPress: () => void; label: string }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!recording) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [recording, pulse]);
  const level = levels.length ? levels[levels.length - 1]! : 0;
  return (
    <View style={styles.micWrap}>
      {recording ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.micRing, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }] }]}
        />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={busy}
        onPress={onPress}
        style={({ pressed }) => [styles.mic, recording ? styles.micOn : null, { transform: [{ scale: recording ? 1 + level * 0.12 : 1 }] }, pressed ? styles.pressed : null]}
      >
        {busy ? <ActivityIndicator color={colors.black} /> : recording ? <Square size={28} color={colors.white} fill={colors.white} /> : <Mic size={34} color={colors.black} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  languages: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  language: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  languageOn: { backgroundColor: gameColors.gold, borderColor: gameColors.gold },
  round: { alignItems: 'center', justifyContent: 'center', backgroundColor: gameColors.panel, borderWidth: 1, borderColor: gameColors.panelEdge },
  roundOn: { backgroundColor: gameColors.gold, borderColor: gameColors.gold },
  card: {
    gap: 10,
    padding: 18,
    borderRadius: radius.xl,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  build: { gap: 12 },
  answer: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: gameColors.panelEdge,
  },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  tile: { minWidth: 44, height: 46, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: gameColors.cream, alignItems: 'center', justifyContent: 'center' },
  tileUsed: { opacity: 0.25 },
  undo: { alignSelf: 'center', padding: 6 },
  micWrap: { alignItems: 'center', justifyContent: 'center', height: 104 },
  micRing: { position: 'absolute', width: 88, height: 88, borderRadius: 44, backgroundColor: gameColors.red },
  mic: { width: 88, height: 88, borderRadius: 44, backgroundColor: gameColors.gold, alignItems: 'center', justifyContent: 'center' },
  micOn: { backgroundColor: gameColors.red },
});
