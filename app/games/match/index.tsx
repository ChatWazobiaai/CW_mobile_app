import { useRouter } from '@/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ProgressBar, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { PieceArt } from '@/games/match/Pieces';
import { useGameProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { LevelMap } from '@/games/ui';
import { colors } from '@/theme';

export default function MatchLevelsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const progress = useGameProgress();

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.matchTitle')} subtitle={t('games.matchSubtitle')} />
      {progress ? (
        <LevelMap
          unlocked={progress.match.unlocked}
          stars={progress.match.stars}
          onPick={(level) => router.push({ pathname: '/games/match/[level]', params: { level: String(level) } })}
          header={
            <View style={styles.intro}>
              <View style={styles.pieces}>
                {[0, 1, 2, 3, 4, 5].map((kind) => (
                  <PieceArt key={kind} kind={kind} special="none" size={40} />
                ))}
              </View>
              <RegularText fontSize={13} color={colors.gray} center>
                {t('games.matchHowTo')}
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
  pieces: { flexDirection: 'row', justifyContent: 'space-between' },
  loading: { marginTop: 40 },
});
