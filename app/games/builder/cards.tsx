import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { PartyPopper, RotateCcw } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { BoldText, Button, MediumText, ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { loadProgress, reviewed, updateProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { prefetchWords } from '@/games/words/audio';
import { ALL_ITEMS, LANGUAGE_NAMES, type WordItem } from '@/games/words/data';
import { ListenButton } from '@/games/words/ui';
import { colors, radius } from '@/theme';

/** Spaced-repetition flashcards from the Word Bank: due cards first; "Got it" spaces a card out, "Again" brings it back. */
export default function FlashcardsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { language } = useLocalSearchParams<{ language?: string }>();
  const [deck, setDeck] = useState<WordItem[] | null>(null);
  const [nextDue, setNextDue] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);
  const flip = useRef(new Animated.Value(0)).current;

  const build = (practiceAll: boolean) => {
    void loadProgress().then((progress) => {
      const now = Date.now();
      const entries = Object.entries(progress.bank).filter(([key]) => ALL_ITEMS.has(key) && (!language || key.startsWith(`${language}:`)));
      const chosen = (practiceAll ? entries : entries.filter(([, entry]) => entry.due <= now))
        .sort(([, a], [, b]) => a.due - b.due)
        .slice(0, 20)
        .map(([key]) => ALL_ITEMS.get(key)!);
      const later = entries.filter(([, entry]) => entry.due > now).map(([, entry]) => entry.due);
      setNextDue(later.length ? Math.min(...later) : null);
      prefetchWords(chosen);
      setDeck(chosen);
      setIndex(0);
      setKnown(0);
      setFlipped(false);
      flip.setValue(0);
    });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- deal the deck once, on open
  useEffect(() => build(false), []);

  const card = deck?.[index] ?? null;
  const turn = () => {
    Animated.timing(flip, { toValue: flipped ? 0 : 1, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
    setFlipped(!flipped);
  };

  const answer = (right: boolean) => {
    if (!card) return;
    void updateProgress((current) => {
      const entry = current.bank[card.key];
      if (!entry) return current;
      return { ...current, bank: { ...current.bank, [card.key]: reviewed(entry, right) } };
    });
    if (right) setKnown((count) => count + 1);
    setIndex(index + 1);
    setFlipped(false);
    flip.setValue(0);
  };

  const front = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '90deg', '90deg'] });
  const back = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-90deg', '-90deg', '0deg'] });
  const done = deck !== null && index >= deck.length;
  const dueLabel = useMemo(() => (nextDue ? new Date(nextDue).toLocaleDateString(i18n.language, { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : null), [nextDue, i18n.language]);

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('words.builder.cardsTitle')} subtitle={language && language in LANGUAGE_NAMES ? LANGUAGE_NAMES[language as keyof typeof LANGUAGE_NAMES] : undefined} />
      {deck && deck.length > 0 ? <ProgressBar progress={index / deck.length} /> : null}
      <View style={styles.body}>
        {deck === null ? null : deck.length === 0 || done ? (
          <View style={styles.empty}>
            <PartyPopper size={48} color={gameColors.gold} />
            <BoldText fontSize={22} style={styles.center}>
              {done ? t('words.cards.doneTitle', { known, total: deck.length }) : t('words.cards.caughtUp')}
            </BoldText>
            <RegularText fontSize={15} color={colors.gray} style={styles.center}>
              {dueLabel ? t('words.cards.nextDue', { when: dueLabel }) : t('words.cards.noneYet')}
            </RegularText>
            <Button title={t('words.cards.practiceAll')} icon={<RotateCcw size={18} color={colors.black} />} onPress={() => build(true)} />
            <Button title={t('words.builder.startLesson')} variant="outline" onPress={() => router.replace({ pathname: '/games/builder/lesson', params: { language: language ?? card?.language ?? 'en' } })} />
          </View>
        ) : card ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={t('words.cards.flip')} onPress={turn} style={styles.cardArea}>
              <Animated.View style={[styles.card, { transform: [{ perspective: 900 }, { rotateY: front }] }]}>
                <MediumText fontSize={12} color={gameColors.gold}>
                  {LANGUAGE_NAMES[card.language].toUpperCase()}
                </MediumText>
                <BoldText fontSize={card.text.length > 24 ? 24 : 34} style={styles.center}>
                  {card.text}
                </BoldText>
                <RegularText fontSize={13} color={colors.gray}>
                  {t('words.cards.tapToFlip')}
                </RegularText>
              </Animated.View>
              <Animated.View style={[styles.card, styles.cardBack, { transform: [{ perspective: 900 }, { rotateY: back }] }]}>
                <BoldText fontSize={24} color={colors.black} style={styles.center}>
                  {t(card.meaningKey)}
                </BoldText>
                <MediumText fontSize={16} color={colors.black} style={styles.center}>
                  /{card.say}/
                </MediumText>
                {card.literal ? (
                  <RegularText fontSize={14} color="#00000099" style={styles.center}>
                    {t('words.literally', { text: t(`words.literal.${card.literal}`) })}
                  </RegularText>
                ) : null}
              </Animated.View>
            </Pressable>
            <View style={styles.listen}>
              <ListenButton item={card} size={56} onError={() => toast.show(t('words.audioFailed'), 'error')} />
            </View>
            {flipped ? (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Button title={t('words.cards.again')} variant="outline" onPress={() => answer(false)} />
                </View>
                <View style={styles.flex}>
                  <Button title={t('words.cards.gotIt')} onPress={() => answer(true)} />
                </View>
              </View>
            ) : (
              <Button title={t('words.cards.show')} variant="outline" onPress={turn} />
            )}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  body: { flex: 1, gap: 16, paddingTop: 16, paddingBottom: 24 },
  empty: { flex: 1, gap: 14, justifyContent: 'center' },
  cardArea: { height: 300 },
  card: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 20,
    borderRadius: radius.xl,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
    backfaceVisibility: 'hidden',
  },
  cardBack: { backgroundColor: gameColors.gold, borderColor: gameColors.gold },
  listen: { alignItems: 'center' },
  row: { flexDirection: 'row', gap: 10 },
});
