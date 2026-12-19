import { useRouter } from '@/hooks/useRouter';
import { BookOpen, ChevronRight, Flame, Lock, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { useGameProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { StarsRow } from '@/games/ui';
import { CardFace } from '@/games/whot/Cards';
import type { Card } from '@/games/whot/engine';
import { WHOT_LEVELS } from '@/games/whot/levels';
import { colors, radius } from '@/theme';

const HERO: Card[] = [
  { id: 'hero-star', shape: 'star', number: 8 },
  { id: 'hero-whot', shape: 'whot', number: 20 },
  { id: 'hero-circle', shape: 'circle', number: 14 },
];

const RULES = ['match', 'whot', 'holdOn', 'pickTwo', 'pickThree', 'suspension', 'market', 'lastCard', 'checkUp', 'tender'] as const;

export default function WhotLevelsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const progress = useGameProgress();
  const whot = progress?.whot;
  const [rules, setRules] = useState(false);

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.whot.title')} subtitle={t('games.whot.subtitle')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          {HERO.map((card, i) => (
            <View key={card.id} style={[styles.heroCard, { transform: [{ rotate: `${(i - 1) * 12}deg` }, { translateY: i === 1 ? -8 : 4 }] }]}>
              <CardFace card={card} width={70} />
            </View>
          ))}
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Trophy size={18} color={gameColors.gold} />
            <BoldText fontSize={18}>{whot?.wins ?? 0}</BoldText>
            <RegularText fontSize={12} color={colors.gray}>
              {t('games.whot.wins')}
            </RegularText>
          </View>
          <View style={styles.stat}>
            <Flame size={18} color={gameColors.red} />
            <BoldText fontSize={18}>{whot?.streak ?? 0}</BoldText>
            <RegularText fontSize={12} color={colors.gray}>
              {t('games.whot.streak')}
            </RegularText>
          </View>
          <View style={styles.stat}>
            <Flame size={18} color={gameColors.gold} />
            <BoldText fontSize={18}>{whot?.bestStreak ?? 0}</BoldText>
            <RegularText fontSize={12} color={colors.gray}>
              {t('games.whot.bestStreak')}
            </RegularText>
          </View>
        </View>

        {WHOT_LEVELS.map((level) => {
          const open = level.number <= (whot?.unlocked ?? 1);
          return (
            <Pressable
              key={level.number}
              accessibilityRole="button"
              accessibilityLabel={t(`games.whot.level.${level.key}`)}
              accessibilityState={{ disabled: !open }}
              disabled={!open}
              onPress={() => router.push({ pathname: '/games/whot/[level]', params: { level: String(level.number) } })}
              style={({ pressed }) => [styles.level, !open ? styles.locked : null, pressed ? styles.pressed : null]}
            >
              <View style={styles.levelNumber}>
                {open ? (
                  <BoldText fontSize={18} color={colors.black}>
                    {level.number}
                  </BoldText>
                ) : (
                  <Lock size={18} color={colors.black} />
                )}
              </View>
              <View style={styles.levelText}>
                <BoldText fontSize={17}>{t(`games.whot.level.${level.key}`)}</BoldText>
                <RegularText fontSize={13} color={colors.gray}>
                  {t(`games.whot.levelHint.${level.key}`)}
                </RegularText>
                <MediumText fontSize={12} color={colors.grayLight}>
                  {t('games.whot.against', { names: level.opponents.join(' & ') })}
                </MediumText>
                {open ? <StarsRow stars={whot?.stars[level.number] ?? 0} size={14} /> : null}
              </View>
              {open ? <ChevronRight size={22} color={colors.white} /> : null}
            </Pressable>
          );
        })}

        <Button title={t('games.whot.howToPlay')} variant="outline" icon={<BookOpen size={18} color={colors.white} />} onPress={() => setRules(true)} />
      </ScrollView>

      <Sheet visible={rules} onClose={() => setRules(false)} closeLabel={t('common.close')} scrollable>
        <BoldText fontSize={20}>{t('games.whot.howToPlay')}</BoldText>
        <ScrollView style={styles.rules} contentContainerStyle={styles.rulesBody} showsVerticalScrollIndicator={false}>
          {RULES.map((rule) => (
            <View key={rule} style={styles.rule}>
              <View style={styles.dot} />
              <RegularText fontSize={15} color={colors.grayLight} style={styles.ruleText}>
                {t(`games.whot.rules.${rule}`)}
              </RegularText>
            </View>
          ))}
        </ScrollView>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14, paddingBottom: 32 },
  hero: { height: 130, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  heroCard: { marginHorizontal: -6 },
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
  level: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: radius.xl,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  locked: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  levelNumber: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: gameColors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelText: { flex: 1, gap: 4 },
  rules: { maxHeight: 420 },
  rulesBody: { gap: 10, paddingBottom: 8 },
  rule: { flexDirection: 'row', gap: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: gameColors.gold, marginTop: 8 },
  ruleText: { flex: 1, lineHeight: 21 },
});
