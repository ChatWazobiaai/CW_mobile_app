import { useRouter } from '@/hooks/useRouter';
import { BookOpen, Layers, Library, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { updateProgress, useGameProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { LANGUAGE_NAMES, WORD_LANGUAGES, type WordLanguage } from '@/games/words/data';
import { LanguagePicker } from '@/games/words/ui';
import { colors, radius } from '@/theme';

export default function LanguageBuilderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const progress = useGameProgress();
  const saved = progress?.builder.language;
  const language: WordLanguage | null = saved && (WORD_LANGUAGES as readonly string[]).includes(saved) ? (saved as WordLanguage) : null;

  const pick = (choice: string) => void updateProgress((current) => ({ ...current, builder: { ...current.builder, language: choice } }));

  const now = Date.now();
  const entries = Object.entries(progress?.bank ?? {}).filter(([key]) => language !== null && key.startsWith(`${language}:`));
  const due = entries.filter(([, entry]) => entry.due <= now).length;
  const mastered = entries.filter(([, entry]) => entry.box >= 3).length;

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('words.builder.title')} subtitle={t('words.builder.subtitle')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <MediumText fontSize={13} color={colors.gray}>
          {t('words.builder.pickFirst').toUpperCase()}
        </MediumText>
        <LanguagePicker value={language} onChange={pick} />

        {language ? (
          <>
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Sparkles size={18} color={gameColors.gold} />
                <BoldText fontSize={18}>{progress?.builder.xp ?? 0}</BoldText>
                <RegularText fontSize={12} color={colors.gray}>
                  {t('words.builder.xp')}
                </RegularText>
              </View>
              <View style={styles.stat}>
                <Library size={18} color={gameColors.green} />
                <BoldText fontSize={18}>{entries.length}</BoldText>
                <RegularText fontSize={12} color={colors.gray}>
                  {t('words.builder.words')}
                </RegularText>
              </View>
              <View style={styles.stat}>
                <Layers size={18} color={gameColors.red} />
                <BoldText fontSize={18}>{mastered}</BoldText>
                <RegularText fontSize={12} color={colors.gray}>
                  {t('words.builder.mastered')}
                </RegularText>
              </View>
            </View>

            <View style={styles.panel}>
              <BoldText fontSize={18}>{t('words.builder.lessonTitle', { language: LANGUAGE_NAMES[language] })}</BoldText>
              <RegularText fontSize={14} color={colors.gray}>
                {t('words.builder.lessonText')}
              </RegularText>
              <Button title={t('words.builder.startLesson')} icon={<BookOpen size={18} color={colors.black} />} onPress={() => router.push({ pathname: '/games/builder/lesson', params: { language } })} />
            </View>

            <View style={styles.panel}>
              <BoldText fontSize={18}>{t('words.builder.cardsTitle')}</BoldText>
              <RegularText fontSize={14} color={colors.gray}>
                {entries.length === 0 ? t('words.builder.cardsEmpty') : t('words.builder.cardsDue', { count: due })}
              </RegularText>
              <Button
                title={t('words.builder.review')}
                variant="outline"
                disabled={entries.length === 0}
                icon={<Layers size={18} color={colors.white} />}
                onPress={() => router.push({ pathname: '/games/builder/cards', params: { language } })}
              />
            </View>

            <Button title={t('words.bank.open')} variant="outline" icon={<Library size={18} color={colors.white} />} onPress={() => router.push({ pathname: '/games/words', params: { language } })} />
          </>
        ) : (
          <RegularText fontSize={14} color={colors.gray}>
            {t('words.builder.pickHint')}
          </RegularText>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14, paddingBottom: 32 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 12,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  panel: {
    gap: 10,
    padding: 16,
    borderRadius: radius.xl,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
});
