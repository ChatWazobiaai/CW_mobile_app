import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Check, Sparkles, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BoldText, Button, MediumText, ProgressBar, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { useToast } from '@/providers/ToastProvider';
import { loadProgress, reviewed, updateProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { playWord, prefetchWords } from '@/games/words/audio';
import { CONCEPT_ICONS, WORD_LANGUAGES, type WordLanguage } from '@/games/words/data';
import { buildLesson, type Exercise } from '@/games/words/lesson';
import { ListenButton, WordCard } from '@/games/words/ui';
import { colors, radius } from '@/theme';

const XP_PER_RIGHT = 10;

export default function BuilderLessonScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ language: string }>();
  const language: WordLanguage = (WORD_LANGUAGES as readonly string[]).includes(params.language ?? '') ? (params.language as WordLanguage) : 'en';

  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [results, setResults] = useState<{ key: string; right: boolean }[]>([]);
  const [finished, setFinished] = useState(false);
  const saved = useRef(false);

  const start = () => {
    void loadProgress().then((progress) => {
      saved.current = false;
      const plain = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
      const lesson = buildLesson(language, progress.bank, (item) => plain(item.text) === plain(t(item.meaningKey)));
      prefetchWords(lesson.map((exercise) => exercise.item));
      setExercises(lesson);
      setIndex(0);
      setAnswer(null);
      setResults([]);
      setFinished(false);
    });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- build the first lesson once, on open
  useEffect(start, []);

  const exercise = exercises?.[index] ?? null;
  const correct = exercise ? (exercise.kind === 'blank' ? exercise.answer : exercise.item.key) : null;
  const right = answer !== null && answer === correct;

  // Listening exercises play the word as soon as they appear.
  useEffect(() => {
    if (exercise?.kind === 'listen') playWord(exercise.item).catch(() => toast.show(t('words.audioFailed'), 'error'));
  }, [exercise, t, toast]);

  const choose = (value: string) => {
    if (answer !== null || !exercise) return;
    setAnswer(value);
    setResults((list) => [...list, { key: exercise.item.key, right: value === correct }]);
  };

  const next = () => {
    if (!exercises) return;
    if (index + 1 >= exercises.length) setFinished(true);
    else {
      setIndex(index + 1);
      setAnswer(null);
    }
  };

  const rightCount = results.filter((result) => result.right).length;
  useEffect(() => {
    if (!finished || saved.current) return;
    saved.current = true;
    const now = Date.now();
    void updateProgress((current) => {
      const bank = { ...current.bank };
      for (const result of results) {
        const entry = bank[result.key] ?? { box: 0, due: now, seen: 0, right: 0, added: now, from: 'builder' as const };
        bank[result.key] = reviewed(entry, result.right, now);
      }
      return {
        ...current,
        bank,
        builder: { ...current.builder, xp: current.builder.xp + rightCount * XP_PER_RIGHT, sessions: current.builder.sessions + 1 },
      };
    });
  }, [finished, results, rightCount]);

  const prompt = useMemo(() => {
    if (!exercise) return '';
    return t(`words.builder.prompt.${exercise.kind}`);
  }, [exercise, t]);

  const optionState = (value: string) => {
    if (answer === null) return null;
    if (value === correct) return styles.optionRight;
    if (value === answer) return styles.optionWrong;
    return styles.optionDim;
  };

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('words.builder.title')} subtitle={exercises ? t('words.say.counter', { current: index + 1, total: exercises.length }) : undefined} />
      <ProgressBar progress={exercises ? (index + (answer !== null ? 1 : 0)) / exercises.length : null} />
      {exercise ? (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <MediumText fontSize={15} color={colors.gray}>
            {prompt}
          </MediumText>

          {exercise.kind === 'picture' && exercise.item.concept ? (
            <View style={styles.picture}>
              {(() => {
                const Icon = CONCEPT_ICONS[exercise.item.concept];
                return Icon ? <Icon size={88} color={gameColors.gold} strokeWidth={1.6} /> : null;
              })()}
            </View>
          ) : null}
          {exercise.kind === 'listen' ? (
            <View style={styles.picture}>
              <ListenButton item={exercise.item} size={96} onError={() => toast.show(t('words.audioFailed'), 'error')} />
            </View>
          ) : null}
          {exercise.kind === 'meaning' ? (
            <View style={styles.prompt}>
              <BoldText fontSize={30} style={styles.center}>
                {exercise.item.text}
              </BoldText>
            </View>
          ) : null}
          {exercise.kind === 'blank' ? (
            <View style={styles.prompt}>
              <BoldText fontSize={26} style={styles.center}>
                {exercise.before ? `${exercise.before} ` : ''}
                <BoldText fontSize={26} color={gameColors.gold}>
                  {answer !== null ? exercise.answer : '____'}
                </BoldText>
                {exercise.after ? `${/^[\p{L}\p{N}]/u.test(exercise.after) ? ' ' : ''}${exercise.after}` : ''}
              </BoldText>
              <RegularText fontSize={15} color={colors.grayLight} style={styles.center}>
                {t(exercise.item.meaningKey)}
              </RegularText>
            </View>
          ) : null}

          <View style={styles.options}>
            {exercise.kind === 'blank'
              ? exercise.choices.map((choice) => (
                  <Pressable
                    key={choice}
                    accessibilityRole="button"
                    onPress={() => choose(choice)}
                    style={({ pressed }) => [styles.option, optionState(choice), pressed ? styles.pressed : null]}
                  >
                    <MediumText fontSize={17}>{choice}</MediumText>
                  </Pressable>
                ))
              : exercise.options.map((option) => (
                  <Pressable
                    key={option.key}
                    accessibilityRole="button"
                    onPress={() => choose(option.key)}
                    style={({ pressed }) => [styles.option, optionState(option.key), pressed ? styles.pressed : null]}
                  >
                    <MediumText fontSize={17}>{exercise.kind === 'picture' ? option.text : t(option.meaningKey)}</MediumText>
                  </Pressable>
                ))}
          </View>

          {answer !== null ? (
            <>
              <View style={[styles.verdict, right ? styles.verdictRight : styles.verdictWrong]}>
                {right ? <Check size={20} color={colors.black} /> : <X size={20} color={colors.white} />}
                <BoldText fontSize={16} color={right ? colors.black : colors.white}>
                  {right ? t('words.builder.right', { xp: XP_PER_RIGHT }) : t('words.builder.wrong')}
                </BoldText>
              </View>
              <WordCard item={exercise.item} showHint showMeaning onAudioError={() => toast.show(t('words.audioFailed'), 'error')} />
              <Button title={index + 1 >= (exercises?.length ?? 0) ? t('words.say.finish') : t('words.next')} onPress={next} />
            </>
          ) : null}
        </ScrollView>
      ) : null}

      <Sheet visible={finished} closeLabel={t('common.close')}>
        <BoldText fontSize={24} style={styles.center}>
          {t('words.builder.doneTitle')}
        </BoldText>
        <View style={styles.doneRow}>
          <Sparkles size={18} color={gameColors.gold} />
          <MediumText fontSize={16}>{t('words.builder.doneScore', { right: rightCount, total: results.length, xp: rightCount * XP_PER_RIGHT })}</MediumText>
        </View>
        <RegularText fontSize={14} color={colors.grayLight} style={styles.center}>
          {t('words.builder.doneText')}
        </RegularText>
        <Button title={t('words.builder.another')} onPress={start} />
        <Button title={t('words.builder.review')} variant="outline" onPress={() => router.replace({ pathname: '/games/builder/cards', params: { language } })} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  body: { gap: 14, paddingTop: 14, paddingBottom: 32 },
  picture: { height: 150, alignItems: 'center', justifyContent: 'center', borderRadius: radius.xl, backgroundColor: gameColors.panel },
  prompt: { gap: 8, paddingVertical: 24, paddingHorizontal: 12, borderRadius: radius.xl, backgroundColor: gameColors.panel },
  options: { gap: 10 },
  option: {
    minHeight: 54,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1.5,
    borderColor: gameColors.panelEdge,
  },
  optionRight: { borderColor: gameColors.green, backgroundColor: '#14D16326' },
  optionWrong: { borderColor: gameColors.red, backgroundColor: '#E4572E26' },
  optionDim: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.lg },
  verdictRight: { backgroundColor: gameColors.green },
  verdictWrong: { backgroundColor: gameColors.red },
  doneRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
