import { useRouter } from '@/hooks/useRouter';
import { Bot, Hash, Users, Zap, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';

import { BoldText, Button, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { LagosScene } from '@/games/ayo/LagosScene';
import { ayoOnline } from '@/games/ayo/online';
import type { AyoLevel } from '@/games/ayo/rules';
import { useGameProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { useToast } from '@/providers/ToastProvider';
import { toApiError } from '@/services/api';
import { colors, fontFamily, radius } from '@/theme';

const LEVELS: AyoLevel[] = ['easy', 'medium', 'hard'];

export default function AyoLobbyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const progress = useGameProgress();
  const [level, setLevel] = useState<AyoLevel>('easy');
  const [code, setCode] = useState('');
  const [pending, setPending] = useState<'quick' | 'create' | 'join' | null>(null);

  const goOnline = async (kind: 'quick' | 'create' | 'join') => {
    setPending(kind);
    try {
      if (kind === 'quick') await ayoOnline.quick();
      else if (kind === 'create') await ayoOnline.create();
      else await ayoOnline.join(code);
      router.push({ pathname: '/games/ayo/play', params: { mode: 'online' } });
    } catch (error) {
      toast.show(toApiError(error).message, 'error');
    } finally {
      setPending(null);
    }
  };

  const record = progress?.ayo;
  const cleanCode = code.trim();

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.ayoTitle')} subtitle={t('games.ayoSubtitle')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.scene}>
          <LagosScene width={width - 32} height={130} />
        </View>
        <RegularText fontSize={14} color={colors.gray}>
          {t('games.ayoHowTo')}
        </RegularText>
        {record && record.wins + record.losses + record.draws > 0 ? (
          <MediumText fontSize={13} color={gameColors.cream}>
            {t('games.record', { wins: record.wins, losses: record.losses, draws: record.draws })}
          </MediumText>
        ) : null}

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Bot size={20} color={gameColors.gold} />
            <BoldText fontSize={17}>{t('games.vsComputer')}</BoldText>
          </View>
          <View style={styles.levels}>
            {LEVELS.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected: option === level }}
                onPress={() => setLevel(option)}
                style={({ pressed }) => [styles.level, option === level ? styles.levelOn : null, pressed ? styles.pressed : null]}
              >
                <MediumText fontSize={14} color={option === level ? colors.black : colors.white}>
                  {t(`games.${option}`)}
                </MediumText>
              </Pressable>
            ))}
          </View>
          <Button
            title={t('games.play')}
            variant="primary"
            onPress={() => router.push({ pathname: '/games/ayo/play', params: { mode: 'computer', level } })}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Users size={20} color={gameColors.gold} />
            <BoldText fontSize={17}>{t('games.online')}</BoldText>
          </View>
          <Button
            title={t('games.quickMatch')}
            variant="primary"
            icon={<Zap size={18} color={colors.black} />}
            loading={pending === 'quick'}
            disabled={pending !== null}
            onPress={() => void goOnline('quick')}
          />
          <RegularText fontSize={12} color={colors.gray}>
            {t('games.quickMatchHint')}
          </RegularText>
          <Button
            title={t('games.inviteContact')}
            variant="light"
            icon={<UserPlus size={18} color={colors.black} />}
            disabled={pending !== null}
            onPress={() => router.push('/games/ayo/invite')}
          />
          <Button
            title={t('games.createTable')}
            variant="outline"
            loading={pending === 'create'}
            disabled={pending !== null}
            onPress={() => void goOnline('create')}
          />
          <View style={styles.joinRow}>
            <View style={styles.codeField}>
              <Hash size={18} color={colors.gray} />
              <TextInput
                value={code}
                onChangeText={(text) => setCode(text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
                placeholder={t('games.codePlaceholder')}
                placeholderTextColor={colors.gray}
                autoCapitalize="characters"
                autoCorrect={false}
                accessibilityLabel={t('games.codeLabel')}
                style={styles.codeInput}
                returnKeyType="go"
                onSubmitEditing={() => cleanCode.length === 5 && void goOnline('join')}
              />
            </View>
            <Button
              title={t('games.join')}
              variant="light"
              compact
              loading={pending === 'join'}
              disabled={pending !== null || cleanCode.length !== 5}
              onPress={() => void goOnline('join')}
            />
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14, paddingBottom: 40 },
  scene: { borderRadius: radius.lg, overflow: 'hidden' },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  levels: { flexDirection: 'row', gap: 8 },
  level: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  levelOn: { backgroundColor: gameColors.gold, borderColor: gameColors.gold },
  pressed: { opacity: 0.75 },
  joinRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  codeField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 50,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  codeInput: { flex: 1, color: colors.white, fontFamily: fontFamily.semiBold, fontSize: 17, letterSpacing: 3 },
});
