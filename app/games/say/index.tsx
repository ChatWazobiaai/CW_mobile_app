import { useRouter } from '@/hooks/useRouter';
import { ChevronRight, Flame, Library, Lock, Mic } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useGameProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { StarsRow } from '@/games/ui';
import { STAGES } from '@/games/words/data';
import { LanguagePicker, type LanguageChoice } from '@/games/words/ui';
import { colors, radius } from '@/theme';

export default function SayItScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const progress = useGameProgress();
  const [language, setLanguage] = useState<LanguageChoice>('yo');
  const speak = progress?.speak;
  const unlocked = speak?.unlocked[language] ?? 1;

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('words.say.title')} subtitle={t('words.say.subtitle')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroMic}>
            <Mic size={34} color={colors.black} />
          </View>
          <View style={styles.flex}>
            <BoldText fontSize={17}>{t('words.say.heroTitle')}</BoldText>
            <RegularText fontSize={13} color={colors.gray}>
              {t('words.say.heroText')}
            </RegularText>
          </View>
        </View>

        <View style={styles.streak}>
          <Flame size={16} color={gameColors.red} />
          <MediumText fontSize={14} color={colors.grayLight}>
            {t('words.say.streak', { count: speak?.streak ?? 0, best: speak?.bestStreak ?? 0 })}
          </MediumText>
        </View>

        <MediumText fontSize={13} color={colors.gray}>
          {t('words.chooseLanguage').toUpperCase()}
        </MediumText>
        <LanguagePicker value={language} onChange={setLanguage} withMix />

        <MediumText fontSize={13} color={colors.gray}>
          {t('words.say.stages').toUpperCase()}
        </MediumText>
        {STAGES.map((stage, index) => {
          const number = index + 1;
          const open = number <= unlocked;
          return (
            <Pressable
              key={stage}
              accessibilityRole="button"
              accessibilityState={{ disabled: !open }}
              disabled={!open}
              onPress={() => router.push({ pathname: '/games/say/play', params: { language, stage } })}
              style={({ pressed }) => [styles.stage, !open ? styles.locked : null, pressed ? styles.pressed : null]}
            >
              <View style={styles.stageNumber}>{open ? <BoldText fontSize={18} color={colors.black}>{number}</BoldText> : <Lock size={18} color={colors.black} />}</View>
              <View style={styles.flex}>
                <BoldText fontSize={17}>{t(`words.stage.${stage}`)}</BoldText>
                <RegularText fontSize={13} color={colors.gray}>
                  {open ? t(`words.stageHint.${stage}`) : t('words.say.unlockHint')}
                </RegularText>
                {open ? <StarsRow stars={speak?.stars[`${language}:${stage}`] ?? 0} size={14} /> : null}
              </View>
              {open ? <ChevronRight size={22} color={colors.white} /> : null}
            </Pressable>
          );
        })}

        <Button title={t('words.bank.open')} variant="outline" icon={<Library size={18} color={colors.white} />} onPress={() => router.push('/games/words')} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  body: { gap: 14, paddingBottom: 32 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: radius.xl,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  heroMic: { width: 64, height: 64, borderRadius: 32, backgroundColor: gameColors.gold, alignItems: 'center', justifyContent: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: radius.xl,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  stageNumber: { width: 44, height: 44, borderRadius: 22, backgroundColor: gameColors.gold, alignItems: 'center', justifyContent: 'center' },
  locked: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
});
