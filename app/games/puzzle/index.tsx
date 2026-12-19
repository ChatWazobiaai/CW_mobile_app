import { useRouter } from '@/hooks/useRouter';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useGameProgress } from '@/games/progress';
import { PROVERBS } from '@/games/proverbs';
import { puzzleLevel } from '@/games/puzzle/engine';
import { PatternPicture, patternShapes } from '@/games/puzzle/Pattern';
import { gameColors } from '@/games/theme';
import { LevelMap } from '@/games/ui';
import { colors, radius } from '@/theme';

export default function PuzzleLevelsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const progress = useGameProgress();
  const unlocked = progress?.puzzle.unlocked ?? 1;
  const previews = useMemo(() => [0, 1, 2, 3].map((i) => patternShapes(puzzleLevel(unlocked + i, PROVERBS.length))), [unlocked]);

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.puzzleTitle')} subtitle={t('games.puzzleSubtitle')} />
      {progress ? (
        <LevelMap
          unlocked={progress.puzzle.unlocked}
          stars={progress.puzzle.stars}
          onPick={(level) => router.push({ pathname: '/games/puzzle/[level]', params: { level: String(level) } })}
          header={
            <View style={styles.intro}>
              <View style={styles.previews}>
                {previews.map((shapes, i) => (
                  <View key={i} style={styles.preview}>
                    <PatternPicture shapes={shapes} pixels={72} />
                  </View>
                ))}
              </View>
              <RegularText fontSize={13} color={colors.gray} center>
                {t('games.puzzleHowTo')}
              </RegularText>
            </View>
          }
        />
      ) : (
        <View style={styles.loading}>
          <ProgressBar style={{ width: 120, alignSelf: 'center' }} accessibilityLabel={t('common.loading')} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 10, paddingBottom: 16 },
  previews: { flexDirection: 'row', justifyContent: 'space-between' },
  preview: { borderRadius: radius.md, overflow: 'hidden' },
  loading: { marginTop: 40 },
});
