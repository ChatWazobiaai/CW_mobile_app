import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Check, Hand, Lightbulb, Mic, RotateCcw, SkipForward, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BoldText, Button, MediumText, ProgressBar, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { useToast } from '@/providers/ToastProvider';
import { addToBank, updateProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { StarsRow } from '@/games/ui';
import { prefetchWords } from '@/games/words/audio';
import { STAGES, WORD_LANGUAGES, acceptedAnswers, itemsFor, piecesOf, shuffle, type Stage, type WordItem, type WordLanguage } from '@/games/words/data';
import { BuildTiles, MicButton, WordCard } from '@/games/words/ui';
import { toApiError } from '@/services/api';
import { checkPronunciation } from '@/services/uploads';
import { colors, radius } from '@/theme';

const ROUND: Record<Stage, number> = { everyday: 8, phrases: 6, twisters: 3 };
type Phase = 'ready' | 'recording' | 'checking' | 'passed' | 'failed';

function roundFor(language: WordLanguage | 'mix', stage: Stage): WordItem[] {
  const pool = language === 'mix' ? WORD_LANGUAGES.flatMap((code) => itemsFor(code, stage)) : itemsFor(language, stage);
  return shuffle(pool).slice(0, ROUND[stage]);
}

/** 3 stars from 85% of the best score, 2 from 60%, 1 from 35%. */
const starsFor = (points: number, max: number) => {
  const ratio = max > 0 ? points / max : 0;
  return ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.35 ? 1 : 0;
};

export default function SayItPlayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ language: string; stage: string }>();
  const language: WordLanguage | 'mix' = params.language === 'mix' || (WORD_LANGUAGES as readonly string[]).includes(params.language ?? '') ? (params.language as WordLanguage | 'mix') : 'en';
  const stage: Stage = (STAGES as readonly string[]).includes(params.stage ?? '') ? (params.stage as Stage) : 'everyday';
  const recorder = useVoiceRecorder();

  const [items, setItems] = useState(() => roundFor(language, stage));
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<'voice' | 'tap'>('voice');
  const [phase, setPhase] = useState<Phase>('ready');
  const [hint, setHint] = useState(false);
  const [tries, setTries] = useState(0);
  const [heard, setHeard] = useState<string | null>(null);
  const [points, setPoints] = useState(0);
  const [passedKeys, setPassedKeys] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const recorded = useRef(false);

  const item = items[index]!;
  const pieces = useMemo(() => piecesOf(item), [item]);
  const max = items.length * 3;

  useEffect(() => prefetchWords(items), [items]);

  const settle = useCallback(
    (passed: boolean, earned: number) => {
      setPhase(passed ? 'passed' : 'failed');
      if (!passed) return;
      setPoints((total) => total + earned);
      setPassedKeys((keys) => [...keys, item.key]);
      void updateProgress((saved) => {
        const streak = saved.speak.streak + 1;
        return { ...saved, speak: { ...saved.speak, streak, bestStreak: Math.max(saved.speak.bestStreak, streak) } };
      });
    },
    [item.key],
  );

  const breakStreak = () => void updateProgress((saved) => ({ ...saved, speak: { ...saved.speak, streak: 0 } }));

  const toggleRecording = async () => {
    if (phase === 'recording') {
      setPhase('checking');
      const note = await recorder.finish();
      if (!note) {
        setPhase('ready');
        toast.show(t('words.say.tooShort'), 'warning');
        return;
      }
      try {
        const result = await checkPronunciation(note.uri, item.language, acceptedAnswers(item));
        setHeard(result.heard);
        setTries((count) => count + 1);
        settle(result.passed, tries === 0 && !hint ? 3 : 2);
      } catch (error) {
        setPhase('ready');
        toast.showError(toApiError(error).code);
      }
      return;
    }
    setHeard(null);
    const started = await recorder.start();
    if (started === 'started') setPhase('recording');
    else {
      // No microphone: the tap-to-build game still works.
      setMode('tap');
      toast.show(t(started === 'denied' ? 'words.say.micDenied' : 'words.say.micFailed'), 'error');
    }
  };

  const next = () => {
    if (phase !== 'passed') breakStreak();
    if (index + 1 >= items.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setPhase('ready');
    setHint(false);
    setTries(0);
    setHeard(null);
  };

  // Record the round once it ends.
  const stars = starsFor(points, max);
  useEffect(() => {
    if (!finished || recorded.current) return;
    recorded.current = true;
    const progressKey = language;
    const stageNumber = STAGES.indexOf(stage) + 1;
    void updateProgress((saved) => ({
      ...saved,
      speak: {
        ...saved.speak,
        stars: { ...saved.speak.stars, [`${progressKey}:${stage}`]: Math.max(saved.speak.stars[`${progressKey}:${stage}`] ?? 0, stars) },
        unlocked: { ...saved.speak.unlocked, [progressKey]: Math.max(saved.speak.unlocked[progressKey] ?? 1, stars > 0 ? stageNumber + 1 : 1) },
      },
    }));
    if (passedKeys.length) void addToBank(passedKeys, 'say');
  }, [finished, language, stage, stars, passedKeys]);

  const restart = () => {
    recorded.current = false;
    setItems(roundFor(language, stage));
    setIndex(0);
    setPhase('ready');
    setHint(false);
    setTries(0);
    setHeard(null);
    setPoints(0);
    setPassedKeys([]);
    setFinished(false);
  };

  const nextStage = STAGES[STAGES.indexOf(stage) + 1];
  const busy = phase === 'checking';

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t(`words.stage.${stage}`)} subtitle={t('words.say.counter', { current: index + 1, total: items.length })} />
      <ProgressBar progress={(index + (phase === 'passed' || phase === 'failed' ? 1 : 0)) / items.length} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <WordCard item={item} showHint={hint} showMeaning onAudioError={() => toast.show(t('words.audioFailed'), 'error')} />

        <View style={styles.tools}>
          <Pressable
            accessibilityRole="button"
            disabled={hint}
            onPress={() => setHint(true)}
            style={({ pressed }) => [styles.tool, hint ? styles.toolUsed : null, pressed ? styles.pressed : null]}
          >
            <Lightbulb size={16} color={gameColors.gold} />
            <MediumText fontSize={13}>{t('words.say.hint')}</MediumText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={phase === 'recording' || busy}
            onPress={() => setMode(mode === 'voice' ? 'tap' : 'voice')}
            style={({ pressed }) => [styles.tool, pressed ? styles.pressed : null]}
          >
            {mode === 'voice' ? <Hand size={16} color={colors.white} /> : <Mic size={16} color={colors.white} />}
            <MediumText fontSize={13}>{mode === 'voice' ? t('words.say.tapMode') : t('words.say.voiceMode')}</MediumText>
          </Pressable>
        </View>

        {phase === 'passed' ? (
          <View style={[styles.verdict, styles.verdictPass]}>
            <Check size={22} color={colors.black} />
            <View style={styles.flex}>
              <BoldText fontSize={17} color={colors.black}>
                {t('words.say.passed')}
              </BoldText>
              {heard ? (
                <RegularText fontSize={13} color={colors.black}>
                  {t('words.say.heard', { text: heard })}
                </RegularText>
              ) : null}
            </View>
          </View>
        ) : null}
        {phase === 'failed' ? (
          <View style={[styles.verdict, styles.verdictFail]}>
            <X size={22} color={colors.white} />
            <View style={styles.flex}>
              <BoldText fontSize={17}>{t('words.say.failed')}</BoldText>
              <RegularText fontSize={13} color={colors.grayLight}>
                {heard ? t('words.say.heard', { text: heard }) : t('words.say.notQuite')}
              </RegularText>
            </View>
          </View>
        ) : null}

        {mode === 'voice' ? (
          phase === 'passed' ? null : (
            <View style={styles.voice}>
              <MicButton
                recording={phase === 'recording'}
                busy={busy}
                levels={recorder.live}
                label={phase === 'recording' ? t('words.say.stop') : t('words.say.record')}
                onPress={() => void toggleRecording()}
              />
              <MediumText fontSize={14} color={colors.gray} style={styles.center}>
                {phase === 'recording' ? t('words.say.listening') : busy ? t('words.say.checking') : phase === 'failed' ? t('words.say.tryAgain') : t('words.say.tapMic')}
              </MediumText>
            </View>
          )
        ) : phase === 'passed' ? null : (
          <BuildTiles key={item.key} pieces={pieces} onDone={(right) => (right ? settle(true, 1) : setPhase('failed'))} />
        )}

        <View style={styles.actions}>
          {phase === 'passed' ? (
            <Button title={index + 1 >= items.length ? t('words.say.finish') : t('words.next')} onPress={next} />
          ) : (
            <Button title={t('words.skip')} variant="outline" compact icon={<SkipForward size={16} color={colors.white} />} disabled={phase === 'recording' || busy} onPress={next} />
          )}
        </View>
      </ScrollView>

      <Sheet visible={finished} closeLabel={t('common.close')}>
        <BoldText fontSize={24} style={styles.center}>
          {stars > 0 ? t('words.say.wellDone') : t('words.say.keepGoing')}
        </BoldText>
        <View style={styles.center}>
          <StarsRow stars={stars} size={30} gap={8} />
        </View>
        <RegularText fontSize={15} color={colors.grayLight} style={styles.center}>
          {t('words.say.summary', { passed: passedKeys.length, total: items.length })}
        </RegularText>
        {stars > 0 && nextStage ? (
          <Button title={t('words.say.nextStage', { stage: t(`words.stage.${nextStage}`) })} onPress={() => router.replace({ pathname: '/games/say/play', params: { language, stage: nextStage } })} />
        ) : null}
        <Button title={t('words.say.again')} variant={stars > 0 && nextStage ? 'outline' : 'primary'} icon={<RotateCcw size={18} color={stars > 0 && nextStage ? colors.white : colors.black} />} onPress={restart} />
        <Button title={t('words.bank.open')} variant="outline" onPress={() => router.replace('/games/words')} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  center: { textAlign: 'center', alignItems: 'center' },
  body: { gap: 14, paddingTop: 14, paddingBottom: 32 },
  tools: { flexDirection: 'row', gap: 10 },
  tool: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  toolUsed: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg },
  verdictPass: { backgroundColor: gameColors.green },
  verdictFail: { backgroundColor: gameColors.panel, borderWidth: 1, borderColor: gameColors.red },
  voice: { gap: 6, alignItems: 'center' },
  actions: { gap: 10 },
});
