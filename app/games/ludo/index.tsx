import { useRouter } from '@/hooks/useRouter';
import { Bot, Dices, Trophy, Users } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { Pawn } from '@/games/ludo/Board3D';
import { COLORS } from '@/games/ludo/engine';
import { updateProgress, useGameProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { colors, radius } from '@/theme';

export type LudoMode = 'duel' | 'four' | 'local';

function Choice({ label, hint, active, onPress, icon }: { label: string; hint?: string; active: boolean; onPress: () => void; icon?: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.choice, active ? styles.choiceOn : null, pressed ? styles.pressed : null]}
    >
      {icon}
      <View style={styles.flex}>
        <MediumText fontSize={15} color={active ? colors.black : colors.white}>
          {label}
        </MediumText>
        {hint ? (
          <RegularText fontSize={12} color={active ? '#00000099' : colors.gray}>
            {hint}
          </RegularText>
        ) : null}
      </View>
    </Pressable>
  );
}

export default function LudoSetupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const progress = useGameProgress();
  const [mode, setMode] = useState<LudoMode>('duel');
  const [humans, setHumans] = useState(2);
  const double = progress?.ludo.double ?? false;
  const pidgin = progress?.ludo.pidgin ?? true;

  const setPref = (change: Partial<{ double: boolean; pidgin: boolean }>) =>
    void updateProgress((current) => ({ ...current, ludo: { ...current.ludo, ...change } }));

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.ludo.title')} subtitle={t('games.ludo.subtitle')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          {COLORS.map((color) => (
            <Pawn key={color} color={color} width={46} />
          ))}
        </View>
        <View style={styles.record}>
          <Trophy size={16} color={gameColors.gold} />
          <MediumText fontSize={14} color={colors.grayLight}>
            {t('games.ludo.record', { wins: progress?.ludo.wins ?? 0, losses: progress?.ludo.losses ?? 0 })}
          </MediumText>
        </View>

        <MediumText fontSize={13} color={colors.gray}>
          {t('games.ludo.mode').toUpperCase()}
        </MediumText>
        <Choice label={t('games.ludo.duel')} hint={t('games.ludo.duelHint')} active={mode === 'duel'} onPress={() => setMode('duel')} icon={<Bot size={20} color={mode === 'duel' ? colors.black : colors.white} />} />
        <Choice label={t('games.ludo.four')} hint={t('games.ludo.fourHint')} active={mode === 'four'} onPress={() => setMode('four')} icon={<Bot size={20} color={mode === 'four' ? colors.black : colors.white} />} />
        <Choice label={t('games.ludo.local')} hint={t('games.ludo.localHint')} active={mode === 'local'} onPress={() => setMode('local')} icon={<Users size={20} color={mode === 'local' ? colors.black : colors.white} />} />
        {mode === 'local' ? (
          <View style={styles.row}>
            {[2, 3, 4].map((n) => (
              <View key={n} style={styles.flex}>
                <Choice label={t('games.ludo.players', { count: n })} active={humans === n} onPress={() => setHumans(n)} />
              </View>
            ))}
          </View>
        ) : null}

        <MediumText fontSize={13} color={colors.gray}>
          {t('games.ludo.dice').toUpperCase()}
        </MediumText>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Choice label={t('games.ludo.oneDie')} active={!double} onPress={() => setPref({ double: false })} icon={<Dices size={18} color={!double ? colors.black : colors.white} />} />
          </View>
          <View style={styles.flex}>
            <Choice label={t('games.ludo.twoDice')} active={double} onPress={() => setPref({ double: true })} icon={<Dices size={18} color={double ? colors.black : colors.white} />} />
          </View>
        </View>

        <View style={styles.toggle}>
          <View style={styles.flex}>
            <MediumText fontSize={15}>{t('games.ludo.pidgin')}</MediumText>
            <RegularText fontSize={12} color={colors.gray}>
              {t('games.ludo.pidginHint')}
            </RegularText>
          </View>
          <Switch value={pidgin} onValueChange={(value) => setPref({ pidgin: value })} trackColor={{ true: gameColors.gold, false: colors.gray65 }} thumbColor={colors.pureWhite} />
        </View>

        <BoldText fontSize={13} color={colors.gray}>
          {t('games.ludo.rulesShort')}
        </BoldText>

        <Button
          title={t('games.ludo.start')}
          variant="primary"
          onPress={() => router.push({ pathname: '/games/ludo/play', params: { mode, humans: String(mode === 'local' ? humans : 1) } })}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: 12, paddingBottom: 32 },
  hero: { flexDirection: 'row', justifyContent: 'center', gap: 14, paddingVertical: 8 },
  record: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  row: { flexDirection: 'row', gap: 10 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  choiceOn: { backgroundColor: gameColors.gold, borderColor: gameColors.gold },
  pressed: { opacity: 0.8 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
});
